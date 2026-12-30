import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { optionalAuth, requireAuth } from '../lib/auth.js';
import { saveSnapshotDataUrl } from '../lib/snapshots.js';
import { enqueueNotification } from '../lib/notifications.js';

export const tableConfigSchema = z.object({
  shape: z.enum(['Rectangle', 'Rounded', 'Oval', 'Round']),
  length: z.number().min(80).max(400),
  width: z.number().min(50).max(200),
  thick: z.number().min(1.5).max(15),
  height: z.number().min(50).max(130),
  wood: z.enum(['Walnut', 'Oak', 'Olive', 'Teak', 'Maple', 'Mahogany', 'Ebony']),
  finish: z.enum(['Matte', 'Satin', 'Gloss']),
  edge: z.enum(['Live edge', 'Straight', 'Bevelled']),
  river: z.enum([
    'Wavy river',
    'Straight river',
    'Two rivers',
    'Epoxy edges',
    'Full epoxy',
    'No epoxy',
  ]),
  rw: z.number().min(0).max(100),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  clear: z.number().min(0).max(100),
  swirl: z.number().min(0).max(100),
  legs: z.enum(['U frame', 'X frame', 'A frame', 'Four posts', 'Angled pins', 'Pedestal']),
  legColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  legSize: z.number().min(1).max(20),
  inset: z.number().min(4).max(80),
  room: z.enum(['Studio', 'White', 'Dark', 'Warm']),
});

const createQuoteSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your name').max(120),
  contact: z.string().trim().min(4, 'Please enter an email or phone number').max(180),
  notes: z.string().trim().max(2000).optional().default(''),
  config: tableConfigSchema,
  snapshotDataUrl: z.string().optional().nullable(),
});

function generateQuoteNumber(): string {
  const year = new Date().getFullYear();
  const suffix = randomBytes(2).toString('hex').toUpperCase();
  return `CST-${year}-${suffix}`;
}

export async function quoteRoutes(app: FastifyInstance) {
  // POST /api/quotes — guest or authenticated customer quote submission
  app.post(
    '/api/quotes',
    {
      preHandler: [optionalAuth],
      config: {
        rateLimit: { max: 10, timeWindow: '1 minute' },
      },
    },
    async (request, reply) => {
      const parsed = createQuoteSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Please check your quote details',
          details: parsed.error.flatten().fieldErrors,
        });
      }

      const { customerName, contact, notes, config, snapshotDataUrl } = parsed.data;
      const quoteNumber = generateQuoteNumber();
      const snapshotUrl = await saveSnapshotDataUrl(snapshotDataUrl, quoteNumber);

      const quote = await prisma.$transaction(async (tx) => {
        const created = await tx.quote.create({
          data: {
            quoteNumber,
            userId: request.authUser?.id ?? null,
            customerName,
            contact,
            notes: notes || null,
            config,
            snapshotUrl,
          },
        });

        await tx.quoteEvent.create({
          data: {
            quoteId: created.id,
            actorId: request.authUser?.id ?? null,
            eventType: 'CREATED',
            payload: {
              source: request.authUser ? 'authenticated_customer' : 'guest',
              wood: config.wood,
              river: config.river,
              shape: config.shape,
            },
          },
        });

        return created;
      });

      const adminEmail = process.env.ADMIN_EMAIL || 'admin@casta.studio';
      void enqueueNotification({
        type: 'NEW_QUOTE_ADMIN',
        to: adminEmail,
        subject: `New Casta Quote ${quote.quoteNumber} — ${config.wood} ${config.river}`,
        text: `Customer: ${customerName} (${contact})\nTable: ${config.shape} ${config.length}x${config.width}cm, ${config.wood}, ${config.river}, ${config.legs}\nNotes: ${notes || 'None'}`,
      });

      return reply.code(201).send({
        quoteNumber: quote.quoteNumber,
        quote,
      });
    }
  );

  // GET /api/quotes/mine — authenticated customer's submitted quotes
  app.get('/api/quotes/mine', { preHandler: [requireAuth] }, async (request) => {
    const quotes = await prisma.quote.findMany({
      where: { userId: request.authUser!.id },
      orderBy: { createdAt: 'desc' },
    });
    return { quotes };
  });
}
