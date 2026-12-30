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

## Planned Endpoints (Stages 8–10)
- `POST /api/quotes` — Submit a quote with `TableConfig` + PNG 3D snapshot (guest or logged-in customer).
- `GET /api/quotes/mine` — List quotes submitted by the logged-in customer.
- `POST /api/designs` & `GET /api/designs/:slug` — Save and load shareable 3D table links.
- `GET /api/admin/quotes` & `PATCH /api/admin/quotes/:id` — Admin dashboard listing, status pipeline updates, pricing, and workshop notes.
