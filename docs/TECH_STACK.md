# Tech Stack — Casta

## 1. Frontend Stack

| Category | Technology | Role in Casta |
| --- | --- | --- |
| **UI Framework** | React 18 + TypeScript | Strict typed component architecture and state management (`TableConfig`). |
| **Build Tool** | Vite 6 | Fast HMR, ES module bundling, and `/api` + `/uploads` dev proxy to Fastify. |
| **3D Engine** | Three.js (`0.170`) | WebGL PBR rendering, `ACESFilmicToneMapping`, `MeshPhysicalMaterial` transmission/clearcoat, custom `BufferGeometry`, and GLSL `onBeforeCompile` shaders. |
| **React 3D Renderer** | `@react-three/fiber` v8 | Declarative R3F scene graph, lifecycle disposal, and responsive `Canvas` DPR management. |
| **3D Helpers** | `@react-three/drei` v9 | `Environment` (HDRI), `ContactShadows`, `OrbitControls`, `useTexture`, `useProgress`. |
| **Animation** | GSAP 3 | `power3.inOut` / `expo.out` camera + target choreography, sliding tab pill, staggered card entrances, `1.4s` Summary wipe, and GPU uniform tweening. |
| **Styling** | Vanilla CSS with CSS Variables | Zero-overhead frosted glass chrome, tabular-nums typography, responsive mobile/tablet rules, and `prefers-reduced-motion` support. |

---

## 2. Backend Stack (`/server`)

| Category | Technology | Role in Casta |
| --- | --- | --- |
| **Runtime** | Node.js 20+ (ESM + TypeScript) | Shared TypeScript types and modern async I/O. |
| **HTTP Framework** | Fastify 5 | High-throughput, low-overhead API with plugin ecosystem (`@fastify/cors`, `@fastify/cookie`, `@fastify/jwt`, `@fastify/rate-limit`, `@fastify/static`). |
| **Validation** | Zod 3 | Strict runtime schema validation for auth payloads, quote submissions, and admin updates. |
| **Primary Database** | PostgreSQL | Relational ACID storage for `users`, `quotes`, `saved_designs`, and `quote_events`, with native `JSONB` for flexible 3D `TableConfig` payloads. |
| **ORM & Migrations** | Prisma 6 | Type-safe database client, versioned SQL migrations (`server/prisma/migrations/`), and admin seeding. |
| **Cache / Sessions / Rate Limit** | Redis (`ioredis`) | Single-use refresh-token session store with instant revocation, sliding-window IP rate limiting, and Stage 10 BullMQ notification queue. |
| **Password Security** | Node `crypto.scrypt` + `timingSafeEqual` | OWASP-approved memory-hard password hashing with 16-byte random salt and zero native C++ build friction on Windows/Linux. |
| **Snapshot Storage** | Local Disk (`/server/uploads/snapshots`) → S3 / Cloudflare R2 | Stores rendered 3D PNG table snapshots attached to quotes and shared designs. |

---

## 3. Hosting & Deployment Blueprint (Production)
- **Frontend**: Static SPA on **Vercel** or **Cloudflare Pages** (CC0 wood textures & HDRI served via edge CDN).
- **Backend API**: Containerized Node.js Fastify server on **Railway**, **Render**, **Fly.io**, or a Linux VPS behind Nginx/Caddy.
- **Database**: Managed **PostgreSQL** (Neon, Railway, RDS, or self-hosted Postgres with daily `pg_dump` backups).
- **Redis**: Managed **Redis** (Upstash, Redis Cloud, or local Redis instance).
- **Object Storage**: **Cloudflare R2** or **AWS S3** for persistent customer 3D PNG snapshots.
