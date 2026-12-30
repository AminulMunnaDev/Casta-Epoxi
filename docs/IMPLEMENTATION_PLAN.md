# Implementation Plan — Casta

## Phase 1: Photorealistic 3D Configurator (Completed)

| Stage | Scope | Status | Key Files |
| --- | --- | --- | --- |
| **Stage 1** | Vite + React + R3F scaffold, CC0 Poly Haven Walnut PBR textures & studio HDRI, separate wood slabs (live edge + end grain), physical translucent epoxy with 3D pearl swirls, bevelled U-frame legs, dark studio cyclorama & 360° OrbitControls. | Done | `src/scene/StudioStage.tsx`, `src/scene/WalnutRiverTable.tsx`, `src/scene/tableGeometry.ts`, `src/scene/TableLegs.tsx` |
| **Stage 2** | Floating frosted-glass `CASTA` top bar, GSAP sliding tab pill, staggered flat option cards (`0.08s` `expo.out`), `1.2s` `power3.inOut` camera + target choreography with drag cancel, 1-deep click queue, wheel/swipe/arrow stepping, `prefers-reduced-motion`. | Done | `src/components/TopBar.tsx`, `src/components/OptionDock.tsx`, `src/scene/CameraRig.tsx`, `src/App.tsx` |
| **Stage 3** | All 4 shapes (`Rectangle`, `Rounded`, `Oval`, `Round`), all 7 CC0 wood species, all 3 finishes & edges, all 6 river styles, all 6 bevelled leg styles, all 4 room moods, and GPU shader expanding-circle material reveal (`0.62–0.68s`). | Done | `src/scene/revealShader.ts`, `src/scene/tableGeometry.ts`, `src/scene/TableLegs.tsx`, `public/textures/wood/*` |
| **Stage 4** | Warm off-white (`#F6F5F2`) editorial Summary screen with `1.4s` right-to-left wipe, synchronized light TopBar, live 3D PNG snapshot capture, click-to-edit spec grid, and copyable quote summary. | Done | `src/components/SummaryScreen.tsx`, `src/styles.css` |
| **Stage 5** | Minimal `CASTA` texture preloader (`StudioLoader`), mobile DPR cap (`1.5`), reduced mobile shadow resolution, portrait camera scaling, safe-area insets, touch-friendly controls, and verified production build. | Done | `src/components/StudioLoader.tsx`, `src/scene/StudioStage.tsx`, `src/scene/CameraRig.tsx` |

---

## Phase 2: Backend API, Auth & Admin Studio Dashboard

### Stage 6 — Backend Scaffold, PostgreSQL & Redis *(Done)*
- Scaffold `/server` with Fastify 5, TypeScript, Zod, Prisma 6, and `ioredis`.
- Define PostgreSQL schema (`users`, `quotes`, `saved_designs`, `quote_events`) on database `casta`.
- Apply initial migration `20261230091158_init`, seed initial `ADMIN` user, and verify `/api/health` (`postgres: true`, `redis: true`).

### Stage 7 — Authentication & RBAC *(Done)*
- Implement `scrypt` password hashing, 15m JWT access tokens, and 7-day `HttpOnly` refresh cookies backed by Redis (`refresh:<token>`) with single-use rotation & logout revocation.
- Build `/api/auth/register`, `/login`, `/refresh`, `/logout`, `/me`, `/admin-check` with Redis rate limiting and `requireAuth` / `optionalAuth` / `requireAdmin` guards.
- Configure Vite `/api` and `/uploads` proxy to `http://localhost:4000`.

### Stage 8 — Live Quote Submission, PNG Snapshot Upload & Shareable Designs *(Next)*
- **Backend (`server/src/routes/quotes.ts`, `server/src/routes/designs.ts`)**:
  - `POST /api/quotes` (`optionalAuth`, rate-limited 5 req/min): validates `TableConfig`, decodes base64 PNG snapshot and saves to `/server/uploads/snapshots/<quoteNumber>.png`, inserts `Quote` + initial `QuoteEvent` (`CREATED`), returns `{ quoteNumber, quote }`.
  - `GET /api/quotes/mine` (`requireAuth`): returns quotes for the logged-in customer.
  - `POST /api/designs` & `GET /api/designs/:slug`: save & retrieve shareable configurations.
- **Frontend**:
  - Create `src/lib/api.ts` typed API client with automatic Bearer token refresh.
  - Wire `SummaryScreen.tsx` to submit live quotes directly to `POST /api/quotes`, display confirmation number (`CST-2026-XXXX`), and support **Share design link** (`?design=<slug>`).
  - Read `?design=<slug>` on app boot in `App.tsx` to hydrate any shared 3D table.
- **Verification**: Submit a quote from the Summary screen, verify PostgreSQL row + saved PNG file on disk, and open a shared `?design=<slug>` link.

### Stage 9 — Protected Admin Studio Dashboard (`/admin`)
- **Backend (`server/src/routes/admin.ts`)**:
  - `GET /api/admin/stats` (`requireAdmin`): KPI counts by status + total quoted value.
  - `GET /api/admin/quotes` (`requireAdmin`): paginated, filterable (status, wood, search query) quote list.
  - `GET /api/admin/quotes/:id` (`requireAdmin`): full quote detail + `events` audit trail.
  - `PATCH /api/admin/quotes/:id` (`requireAdmin`): update `status`, `quotedPriceCents`, `adminNotes`, and append a `QuoteEvent`.
- **Frontend**:
  - Lightweight client-side routing (`/`, `/admin`, `/admin/login`) so the 3D studio stays bundle-lean.
  - Build **Admin Login** + **Admin Dashboard** in Casta's warm off-white editorial aesthetic: KPI strip, filterable quotes table, detail slide-over drawer with the customer's 3D PNG snapshot, pricing/status controls, audit log, and **"Open in 3D Studio"** button.
- **Verification**: Log in as `ADMIN`, verify non-admin gets `403`, update a quote's status and price, and confirm persistence + audit trail.

### Stage 10 — Customer Portal & Email Notifications
- **Customer Account Drawer**: Optional Sign In / Register modal in the 3D studio header + **"My Designs & Quotes"** drawer showing saved tables and live quote statuses.
- **Notification Worker**: Redis-backed job queue (`bullmq`) + SMTP/Resend email adapter sending workshop alerts on new quotes and customer updates when a quote moves to `QUOTED`.
- **Production Hardening**: Environment validation, S3/R2 storage toggle, final build & end-to-end smoke test.
