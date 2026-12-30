import { TableConfig } from '../types/table';

export type UserRole = 'CUSTOMER' | 'ADMIN';
export type QuoteStatus =
  | 'NEW'
  | 'REVIEWED'
  | 'QUOTED'
  | 'IN_PRODUCTION'
  | 'COMPLETED'
  | 'CANCELLED';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  createdAt: string;
}

export interface QuoteRecord {
  id: string;
  quoteNumber: string;
  userId: string | null;
  customerName: string;
  contact: string;
  notes: string | null;
  config: TableConfig;
  snapshotUrl: string | null;
  status: QuoteStatus;
  quotedPriceCents: number | null;
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
  events?: QuoteEventRecord[];
}

export interface QuoteEventRecord {
  id: string;
  eventType: string;
  payload: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; email: string; fullName: string } | null;
}

export interface SavedDesignRecord {
  id: string;
  userId: string | null;
  shareSlug: string;
  title: string;
  config: TableConfig;
  snapshotUrl: string | null;
  createdAt: string;
}

export interface AdminStats {
  totalQuotes: number;
  totalUsers: number;
  byStatus: Record<QuoteStatus, number>;
  pipelineValueCents: number;
}

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

async function rawFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(url, { ...init, headers, credentials: 'include' });
}

export async function apiFetch<T>(url: string, init: RequestInit = {}, retryAuth = true): Promise<T> {
  let res = await rawFetch(url, init);

  if (res.status === 401 && retryAuth && !url.includes('/api/auth/')) {
    const refreshed = await refreshSession();
    if (refreshed) {
      res = await rawFetch(url, init);
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

/* ================= Auth ================= */
export async function registerUser(payload: {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
}): Promise<{ accessToken: string; user: AuthUser }> {
  const data = await apiFetch<{ accessToken: string; user: AuthUser }>(
    '/api/auth/register',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    false
  );
  setAccessToken(data.accessToken);
  return data;
}

export async function loginUser(email: string, password: string): Promise<{ accessToken: string; user: AuthUser }> {
  const data = await apiFetch<{ accessToken: string; user: AuthUser }>(
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    },
    false
  );
  setAccessToken(data.accessToken);
  return data;
}

export async function refreshSession(): Promise<{ accessToken: string; user: AuthUser } | null> {
  try {
    const res = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      credentials: 'include',
    });
    if (!res.ok) {
      setAccessToken(null);
      return null;
    }
    const data = (await res.json()) as { accessToken: string; user: AuthUser };
    setAccessToken(data.accessToken);
    return data;
  } catch {
    setAccessToken(null);
    return null;
  }
}

export async function logoutUser(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      credentials: 'include',
    });
  } finally {
    setAccessToken(null);
  }
}

/* ================= Quotes & Shared Designs ================= */
export async function submitQuote(payload: {
  customerName: string;
  contact: string;
  notes?: string;
  config: TableConfig;
  snapshotDataUrl?: string | null;
}): Promise<{ quoteNumber: string; quote: QuoteRecord }> {
  return apiFetch('/api/quotes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createSharedDesign(payload: {
  title?: string;
  config: TableConfig;
  snapshotDataUrl?: string | null;
}): Promise<{ shareSlug: string }> {
  return apiFetch('/api/designs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getSharedDesign(slug: string): Promise<{ design: { title: string; config: TableConfig } }> {
  return apiFetch(`/api/designs/${encodeURIComponent(slug)}`, {}, false);
}

export async function getMyQuotes(): Promise<{ quotes: QuoteRecord[] }> {
  return apiFetch('/api/quotes/mine');
}

export async function getMyDesigns(): Promise<{ designs: SavedDesignRecord[] }> {
  return apiFetch('/api/designs/mine');
}

export async function deleteMyDesign(id: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/designs/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/* ================= Admin Studio ================= */
export async function getAdminStats(): Promise<AdminStats> {
  return apiFetch('/api/admin/stats');
}

export async function getAdminQuotes(params?: {
  status?: string;
  wood?: string;
  q?: string;
}): Promise<{ quotes: QuoteRecord[]; total: number }> {
  const sp = new URLSearchParams();
  if (params?.status && params.status !== 'ALL') sp.set('status', params.status);
  if (params?.wood && params.wood !== 'ALL') sp.set('wood', params.wood);
  if (params?.q?.trim()) sp.set('q', params.q.trim());
  const qs = sp.toString();
  return apiFetch(`/api/admin/quotes${qs ? `?${qs}` : ''}`);
}

export async function getAdminQuoteDetail(id: string): Promise<{ quote: QuoteRecord }> {
  return apiFetch(`/api/admin/quotes/${encodeURIComponent(id)}`);
}

export async function updateAdminQuote(
  id: string,
  payload: {
    status?: QuoteStatus;
    quotedPriceCents?: number | null;
    adminNotes?: string | null;
  }
): Promise<{ quote: QuoteRecord }> {
  return apiFetch(`/api/admin/quotes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
