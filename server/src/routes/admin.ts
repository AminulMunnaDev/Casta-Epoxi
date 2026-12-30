import type { FastifyInstance } from 'fastify';
import { Prisma, QuoteStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAdmin } from '../lib/auth.js';
import { enqueueNotification, looksLikeEmail } from '../lib/notifications.js';

const listQuerySchema = z.object({
  status: z.nativeEnum(QuoteStatus).optional(),
  wood: z.string().trim().optional(),
  q: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

const patchQuoteSchema = z.object({
  status: z.nativeEnum(QuoteStatus).optional(),
  quotedPriceCents: z.number().int().min(0).max(500_000_000).nullable().optional(),
  adminNotes: z.string().max(4000).nullable().optional(),
});

export async function adminRoutes(app: FastifyInstance) {
  // GET /api/admin/stats — KPI overview for the Studio Dashboard
  app.get('/api/admin/stats', { preHandler: [requireAdmin] }, async () => {
    const [grouped, totalQuotes, totalUsers, priceAgg] = await Promise.all([
      prisma.quote.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      prisma.quote.count(),
      prisma.user.count(),
      prisma.quote.aggregate({
        _sum: { quotedPriceCents: true },
        where: {
          status: { in: ['QUOTED', 'IN_PRODUCTION', 'COMPLETED'] },
        },
      }),
    ]);

    const byStatus: Record<string, number> = {
      NEW: 0,
      REVIEWED: 0,
      QUOTED: 0,
      IN_PRODUCTION: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };
    for (const row of grouped) {
      byStatus[row.status] = row._count._all;
    }

    return {
      totalQuotes,
      totalUsers,
      byStatus,
      pipelineValueCents: priceAgg._sum.quotedPriceCents ?? 0,
    };
  });

  // GET /api/admin/quotes — filterable, searchable quote list
  app.get('/api/admin/quotes', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = listQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Invalid query parameters' });
    }

    const { status, wood, q, limit, offset } = parsed.data;
    const where: Prisma.QuoteWhereInput = {};

    if (status) where.status = status;
    if (wood) {
      where.config = { path: ['wood'], equals: wood };
    }
    if (q) {
      where.OR = [
        { quoteNumber: { contains: q, mode: 'insensitive' } },
        { customerName: { contains: q, mode: 'insensitive' } },
        { contact: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [quotes, total] = await Promise.all([
      prisma.quote.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.quote.count({ where }),
    ]);

    return { quotes, total };
  });

  // GET /api/admin/quotes/:id — single quote with full audit trail
  app.get<{ Params: { id: string } }>(
    '/api/admin/quotes/:id',
    { preHandler: [requireAdmin] },
    async (request, reply) => {
      const quote = await prisma.quote.findUnique({
        where: { id: request.params.id },
        include: {
          user: {
            select: { id: true, email: true, fullName: true, phone: true },
          },
          events: {
            orderBy: { createdAt: 'desc' },
            include: {
              actor: {
                select: { id: true, email: true, fullName: true },
              },
            },
          },
        },
      });

      if (!quote) {
        return reply.code(404).send({ error: 'Quote not found' });
      }
      return { quote };
    }
  );

  // PATCH /api/admin/quotes/:id — update status, quoted price, or workshop notes
  app.patch<{ Params: { id: string } }>(
    '/api/admin/quotes/:id',
    { preHandler: [requireAdmin] },
    async (request, reply) => {
      const parsed = patchQuoteSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Invalid update payload',
          details: parsed.error.flatten().fieldErrors,
        });
      }

      const existing = await prisma.quote.findUnique({ where: { id: request.params.id } });
      if (!existing) {
        return reply.code(404).send({ error: 'Quote not found' });
      }

      const data: Prisma.QuoteUpdateInput = {};
      const changes: Record<string, unknown> = {};

      if (parsed.data.status !== undefined && parsed.data.status !== existing.status) {
        data.status = parsed.data.status;
        changes.status = { from: existing.status, to: parsed.data.status };
      }
      if (
        parsed.data.quotedPriceCents !== undefined &&
        parsed.data.quotedPriceCents !== existing.quotedPriceCents
      ) {
        data.quotedPriceCents = parsed.data.quotedPriceCents;
        changes.quotedPriceCents = {
          from: existing.quotedPriceCents,
          to: parsed.data.quotedPriceCents,
        };
      }
      if (
        parsed.data.adminNotes !== undefined &&
        parsed.data.adminNotes !== existing.adminNotes
      ) {
        data.adminNotes = parsed.data.adminNotes;
        changes.adminNotesUpdated = true;
      }

      const updated = await prisma.$transaction(async (tx) => {
        const next = await tx.quote.update({
          where: { id: existing.id },
          data,
        });

        if (Object.keys(changes).length > 0) {
          await tx.quoteEvent.create({
            data: {
              quoteId: existing.id,
              actorId: request.authUser!.id,
              eventType: changes.status ? 'STATUS_CHANGED' : 'UPDATED',
              payload: changes as Prisma.InputJsonValue,
            },
          });
        }

        return tx.quote.findUnique({
          where: { id: existing.id },
          include: {
            events: {
              orderBy: { createdAt: 'desc' },
              include: {
                actor: { select: { id: true, email: true, fullName: true } },
              },
            },
          },
        });
      });

      if (
        updated &&
        changes.status &&
        (updated.status === 'QUOTED' || updated.status === 'IN_PRODUCTION') &&
        looksLikeEmail(updated.contact)
      ) {
        const priceStr =
          updated.quotedPriceCents != null
            ? `$${Math.round(updated.quotedPriceCents / 100).toLocaleString()}`
            : 'Pending';
        void enqueueNotification({
          type: 'QUOTE_STATUS_CUSTOMER',
          to: updated.contact.trim(),
          subject: `Casta Update: Quote ${updated.quoteNumber} is now ${updated.status.replace('_', ' ')}`,
          text: `Hi ${updated.customerName},\n\nYour custom table quote (${updated.quoteNumber}) status has been updated to ${updated.status.replace('_', ' ')}.\nEstimated Price: ${priceStr}\n\nThank you for designing with Casta Studio.`,
        });
      }

      return { quote: updated };
    }
  );
}
