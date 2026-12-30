import type { FastifyInstance } from 'fastify';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import {
  clearRefreshCookie,
  consumeRefreshSession,
  createRefreshSession,
  REFRESH_COOKIE_NAME,
  requireAdmin,
  requireAuth,
  revokeRefreshSession,
  setRefreshCookie,
} from '../lib/auth.js';

const registerSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

function sanitizeUser(u: {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  createdAt: Date;
}) {
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    phone: u.phone,
    role: u.role,
    createdAt: u.createdAt,
  };
}

export async function authRoutes(app: FastifyInstance) {
  // POST /api/auth/register
  app.post(
    '/api/auth/register',
    {
      config: {
        rateLimit: { max: 10, timeWindow: '1 minute' },
      },
    },
    async (request, reply) => {
      const parsed = registerSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'Invalid registration data',
          details: parsed.error.flatten().fieldErrors,
        });
      }

      const email = parsed.data.email.toLowerCase();
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return reply.code(409).send({ error: 'An account with this email already exists' });
      }

      const passwordHash = await hashPassword(parsed.data.password);
      const user = await prisma.user.create({
        data: {
          email,
          passwordHash,
          fullName: parsed.data.fullName,
          phone: parsed.data.phone || null,
          role: UserRole.CUSTOMER,
        },
      });

      const accessToken = app.jwt.sign(
        { sub: user.id, email: user.email, role: user.role },
        { expiresIn: '15m' }
      );
      const refreshToken = await createRefreshSession(user.id);
      setRefreshCookie(reply, refreshToken);

      return reply.code(201).send({
        accessToken,
        user: sanitizeUser(user),
      });
    }
  );

  // POST /api/auth/login
  app.post(
    '/api/auth/login',
    {
      config: {
        rateLimit: { max: 15, timeWindow: '1 minute' },
      },
    },
    async (request, reply) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Email and password are required' });
      }

      const email = parsed.data.email.toLowerCase();
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        return reply.code(401).send({ error: 'Invalid email or password' });
      }

      const valid = await verifyPassword(parsed.data.password, user.passwordHash);
      if (!valid) {
        return reply.code(401).send({ error: 'Invalid email or password' });
      }

      const accessToken = app.jwt.sign(
        { sub: user.id, email: user.email, role: user.role },
        { expiresIn: '15m' }
      );
      const refreshToken = await createRefreshSession(user.id);
      setRefreshCookie(reply, refreshToken);

      return reply.send({
        accessToken,
        user: sanitizeUser(user),
      });
    }
  );

  // POST /api/auth/refresh
  app.post('/api/auth/refresh', async (request, reply) => {
    const token = request.cookies?.[REFRESH_COOKIE_NAME];
    if (!token) {
      return reply.code(401).send({ error: 'Missing refresh session' });
    }

    const userId = await consumeRefreshSession(token);
    if (!userId) {
      clearRefreshCookie(reply);
      return reply.code(401).send({ error: 'Refresh session expired or revoked' });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      clearRefreshCookie(reply);
      return reply.code(401).send({ error: 'Account not found' });
    }

    const accessToken = app.jwt.sign(
      { sub: user.id, email: user.email, role: user.role },
      { expiresIn: '15m' }
    );
    const nextRefresh = await createRefreshSession(user.id);
    setRefreshCookie(reply, nextRefresh);

    return reply.send({
      accessToken,
      user: sanitizeUser(user),
    });
  });

  // POST /api/auth/logout
  app.post('/api/auth/logout', async (request, reply) => {
    const token = request.cookies?.[REFRESH_COOKIE_NAME];
    if (token) {
      await revokeRefreshSession(token);
    }
    clearRefreshCookie(reply);
    return reply.send({ ok: true });
  });

  // GET /api/auth/me
  app.get('/api/auth/me', { preHandler: [requireAuth] }, async (request, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: request.authUser!.id },
    });
    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }
    return reply.send({ user: sanitizeUser(user) });
  });

  // GET /api/auth/admin-check (verifies RBAC guard)
  app.get('/api/auth/admin-check', { preHandler: [requireAdmin] }, async (request) => {
    return { ok: true, admin: request.authUser };
  });
}
