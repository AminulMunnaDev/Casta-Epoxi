import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { prisma } from './lib/prisma.js';
import { redis } from './lib/redis.js';
import { authRoutes } from './routes/auth.js';
import { quoteRoutes } from './routes/quotes.js';
import { designRoutes } from './routes/designs.js';
import { adminRoutes } from './routes/admin.js';

const PORT = Number(process.env.PORT || 4000);
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(path.join(UPLOADS_DIR, 'snapshots'), { recursive: true });

export async function buildApp() {
  const app = Fastify({
    logger: true,
    bodyLimit: 10 * 1024 * 1024, // 10 MB for 3D PNG snapshots
  });

  await app.register(cors, {
    origin: CORS_ORIGIN,
    credentials: true,
  });

  await app.register(cookie);

  await app.register(jwt, {
    secret: process.env.JWT_ACCESS_SECRET || 'casta-dev-access-secret',
  });

  await app.register(rateLimit, {
    max: 120,
    timeWindow: '1 minute',
    redis,
  });

  await app.register(fastifyStatic, {
    root: UPLOADS_DIR,
    prefix: '/uploads/',
  });

  await app.register(authRoutes);
  await app.register(quoteRoutes);
  await app.register(designRoutes);
  await app.register(adminRoutes);

  // Live health check verifying both PostgreSQL and Redis
  app.get('/api/health', async (_req, reply) => {
    const checks = { postgres: false, redis: false };

    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.postgres = true;
    } catch (err) {
      app.log.error(err, 'Postgres health check failed');
    }

    try {
      if (redis.status === 'wait') await redis.connect();
      const pong = await redis.ping();
      checks.redis = pong === 'PONG';
    } catch (err) {
      app.log.error(err, 'Redis health check failed');
    }

    const ok = checks.postgres && checks.redis;
    return reply.code(ok ? 200 : 503).send({
      status: ok ? 'ok' : 'degraded',
      service: 'casta-server',
      checks,
      timestamp: new Date().toISOString(),
    });
  });

  return app;
}

async function start() {
  const app = await buildApp();
  try {
    if (redis.status === 'wait') {
      await redis.connect();
    }
    await app.listen({ port: PORT, host: '0.0.0.0' });
    console.log(`Casta API listening on http://localhost:${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
