import { randomBytes } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { UserRole } from '@prisma/client';
import { redis } from './redis.js';

export const REFRESH_COOKIE_NAME = 'casta_refresh';
const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthUserPayload {
  id: string;
  email: string;
  role: UserRole;
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUserPayload;
  }
}

export async function createRefreshSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString('hex');
  await redis.set(`refresh:${token}`, userId, 'EX', REFRESH_TTL_SECONDS);
  return token;
}

export async function consumeRefreshSession(token: string): Promise<string | null> {
  const key = `refresh:${token}`;
  const userId = await redis.get(key);
  if (!userId) return null;
  await redis.del(key);
  return userId;
}

export async function revokeRefreshSession(token: string): Promise<void> {
  await redis.del(`refresh:${token}`);
}

export function setRefreshCookie(reply: FastifyReply, token: string): void {
  reply.setCookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth',
    maxAge: REFRESH_TTL_SECONDS,
  });
}

export function clearRefreshCookie(reply: FastifyReply): void {
  reply.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth',
  });
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  try {
    const decoded = await request.jwtVerify<{ sub: string; email: string; role: UserRole }>();
    request.authUser = {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role,
    };
  } catch {
    return reply.code(401).send({ error: 'Unauthorized' });
  }
}

export async function optionalAuth(request: FastifyRequest): Promise<void> {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return;
  try {
    const decoded = await request.jwtVerify<{ sub: string; email: string; role: UserRole }>();
    request.authUser = {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role,
    };
  } catch {
    // Ignore invalid optional token for guest endpoints
  }
}

export async function requireAdmin(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  await requireAuth(request, reply);
  if (reply.sent) return;
  if (request.authUser?.role !== 'ADMIN') {
    return reply.code(403).send({ error: 'Admin access required' });
  }
}
