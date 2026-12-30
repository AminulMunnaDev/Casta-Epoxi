# Casta API Reference

Base URL (local): `http://localhost:4000`  
Vite dev proxy: `http://localhost:5173/api/*` → `http://localhost:4000/api/*`

---

## Health

### `GET /api/health`
Verifies live PostgreSQL and Redis connectivity.

**Response `200 OK`**
```json
{
  "status": "ok",
  "service": "casta-server",
  "checks": {
    "postgres": true,
    "redis": true
  },
  "timestamp": "2026-12-30T09:12:36.281Z"
}
```

---

## Authentication (`/api/auth`)

Auth uses short-lived **JWT Bearer access tokens (`15m`)** paired with **`HttpOnly`, `SameSite=Lax` refresh cookies (`casta_refresh`, 7-day TTL)** stored in Redis under `refresh:<token>` with single-use rotation.

### `POST /api/auth/register`
Creates a new `CUSTOMER` account. Rate limit: `10 req / min`.

**Body**
```json
{
  "email": "customer@example.com",
  "password": "securepassword123",
  "fullName": "Alex Rivera",
  "phone": "+1 555 0100"
}
```
**Response `201 Created`** — Sets `casta_refresh` cookie and returns `{ accessToken, user }`.

### `POST /api/auth/login`
Authenticates an existing `CUSTOMER` or `ADMIN`. Rate limit: `15 req / min`.

**Body**
```json
{
  "email": "admin@gmail.com",
  "password": "your-password"
}
```
**Response `200 OK`** — Sets `casta_refresh` cookie and returns `{ accessToken, user }`.

### `POST /api/auth/refresh`
Consumes the `casta_refresh` cookie from Redis, issues a rotated refresh cookie, and returns a fresh `{ accessToken, user }`. Returns `401` if expired or revoked.

### `POST /api/auth/logout`
Deletes the `casta_refresh` session key from Redis and clears the cookie. Returns `{ "ok": true }`.

### `GET /api/auth/me`
Requires `Authorization: Bearer <accessToken>`. Returns `{ user }`.

### `GET /api/auth/admin-check`
Requires `ADMIN` role. Returns `200 { ok: true, admin }` for admins or `403 Forbidden` for customers.

---

## Quotes (`/api/quotes`)

### `POST /api/quotes`
Submits a bespoke table quote request (guest or signed-in customer). Rate limit: `10 req / min`. Decodes optional `snapshotDataUrl` (PNG) and stores it under `/uploads/snapshots/`, creates a `Quote` + `CREATED` audit `QuoteEvent`, and enqueues an admin notification in Redis.

### `GET /api/quotes/mine`
Requires `Authorization: Bearer <accessToken>`. Returns all quotes submitted by the signed-in customer.

---

## Shareable & Saved Designs (`/api/designs`)

### `POST /api/designs`
Saves a `TableConfig` + optional PNG snapshot and returns `{ shareSlug, design }`.

### `GET /api/designs/:slug`
Public endpoint returning `{ design }` so `/?design=<slug>` loads the exact table in 3D.

### `GET /api/designs/mine` & `DELETE /api/designs/:id`
Authenticated customer endpoints to list or delete owned saved designs.

---

## Admin Studio (`/api/admin`) — Requires `ADMIN` Role

### `GET /api/admin/stats`
Returns `{ totalQuotes, totalUsers, byStatus, pipelineValueCents }`.

### `GET /api/admin/quotes`
Supports `?status=`, `?wood=`, `?q=`, `?limit=`, `?offset=`.

### `GET /api/admin/quotes/:id`
Returns full quote detail including `user` and `events` audit trail.

### `PATCH /api/admin/quotes/:id`
Updates `status`, `quotedPriceCents`, and/or `adminNotes`, records a `QuoteEvent`, and enqueues a customer notification in Redis when transitioning to `QUOTED` or `IN_PRODUCTION`.
