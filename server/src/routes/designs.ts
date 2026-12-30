import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { optionalAuth, requireAuth } from '../lib/auth.js';
import { saveSnapshotDataUrl } from '../lib/snapshots.js';
import { tableConfigSchema } from './quotes.js';

const createDesignSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  config: tableConfigSchema,
  snapshotDataUrl: z.string().optional().nullable(),
});

export async function designRoutes(app: FastifyInstance) {
  // POST /api/designs — save & generate a shareable design slug
  app.post(
    '/api/designs',
    {
      preHandler: [optionalAuth],
      config: {
        rateLimit: { max: 20, timeWindow: '1 minute' },
      },
    },
    async (request, reply) => {
      const parsed = createDesignSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Invalid design configuration' });
      }

      const { config, snapshotDataUrl } = parsed.data;
      const shareSlug = randomBytes(5).toString('base64url');
      const title = parsed.data.title || `${config.wood} ${config.river} Table`;
      const snapshotUrl = await saveSnapshotDataUrl(snapshotDataUrl, `design-${shareSlug}`);

      const design = await prisma.savedDesign.create({
        data: {
          userId: request.authUser?.id ?? null,
          shareSlug,
          title,
          config,
          snapshotUrl,
        },
      });

      return reply.code(201).send({
        shareSlug: design.shareSlug,
        design,
      });
    }
  );

  // GET /api/designs/mine — list authenticated customer's saved designs
  app.get('/api/designs/mine', { preHandler: [requireAuth] }, async (request) => {
    const designs = await prisma.savedDesign.findMany({
      where: { userId: request.authUser!.id },
      orderBy: { createdAt: 'desc' },
    });
    return { designs };
  });

  // DELETE /api/designs/:id — delete an owned saved design
  app.delete<{ Params: { id: string } }>(
    '/api/designs/:id',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const existing = await prisma.savedDesign.findUnique({
        where: { id: request.params.id },
      });
      if (!existing || existing.userId !== request.authUser!.id) {
        return reply.code(404).send({ error: 'Design not found' });
      }
      await prisma.savedDesign.delete({ where: { id: existing.id } });
      return { ok: true };
    }
  );

  // GET /api/designs/:slug — load a shared 3D table configuration
  app.get<{ Params: { slug: string } }>('/api/designs/:slug', async (request, reply) => {
    const design = await prisma.savedDesign.findUnique({
      where: { shareSlug: request.params.slug },
    });
    if (!design) {
      return reply.code(404).send({ error: 'Shared design not found' });
    }
    return { design };
  });
}
