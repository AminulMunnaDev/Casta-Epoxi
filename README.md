# Casta — Bespoke 3D Epoxy Table Studio

A photorealistic 3D web configurator for custom epoxy resin dining tables, paired with a Fastify + PostgreSQL + Redis backend for user authentication, quote management, and a studio admin dashboard.

---

## Features

### 3D Configurator (Frontend)
- **Photorealistic 3D Table**: Separate interlocking 3D meshes for wood slabs (natural live edges, straight, bevelled, and cut end grain), physical translucent epoxy resin (`transmission`, `thickness`, `ior`, `attenuationColor`, `clearcoat`, plus suspended 3D pearl mica swirls), and bevelled steel legs.
- **CC0 PBR Wood Textures**: 7 wood species sourced from Poly Haven (`Walnut`, `Oak`, `Olive`, `Teak`, `Maple`, `Mahogany`/Sapele, `Ebony`/Flamed Black) with diffuse, roughness, and normal maps.
- **Full Customization**:
  - **Size & shape**: Rectangle, Rounded, Oval, Round; Length/Diameter (`100–320 cm`), Width (`60–140 cm`), Thickness (`2–10 cm`), Height (`65–110 cm`).
  - **Wood**: 7 species, Matte/Satin/Gloss finish, Live edge/Straight/Bevelled edge.
  - **Epoxy**: Wavy river, Straight river, Two rivers, Epoxy edges, Full epoxy, No epoxy; River width, Resin color + custom picker, Opacity, Pearl swirl.
  - **Legs**: U frame, X frame, A frame, Four posts, Angled pins, Pedestal; Color, Thickness, End inset.
  - **Room**: Studio, White, Dark, Warm lighting & cyclorama presets.
- **Studio Motion & UX**:
  - GSAP `1.2s` `power3.inOut` camera + target choreography per step (cancels immediately on user drag).
  - GPU shader expanding-circle material reveal (`0.62–0.68s`) for wood, resin color, and river transitions.
  - Warm off-white (`#F6F5F2`) editorial Summary screen with `1.4s` right-to-left wipe and live 3D snapshot capture.
  - 360° damped OrbitControls (including underneath), queued clicks, scroll/swipe/arrow stepping, `prefers-reduced-motion` support, minimal preloader, and mobile DPR cap (`1.5`).

### Backend API (`/server`)
- **Fastify + TypeScript + Zod** REST API
- **PostgreSQL + Prisma ORM** (`users`, `quotes`, `saved_designs`, `quote_events`)
- **Redis (`ioredis`)** for refresh-token session storage/revocation and sliding-window rate limiting
- **Role-Based Auth**: `scrypt` password hashing, 15-minute JWT access tokens, 7-day `HttpOnly` refresh cookies with rotation, and `CUSTOMER` / `ADMIN` guards.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite, TypeScript, Three.js, React Three Fiber, `@react-three/drei`, GSAP |
| Backend | Node.js, TypeScript, Fastify 5, Zod |
| Database & Cache | PostgreSQL, Prisma 6, Redis (`ioredis`) |

---

## Local Setup

### Prerequisites
- Node.js 20+
- PostgreSQL (running on `localhost:5432`)
- Redis (running on `localhost:6379`)

### 1. Create PostgreSQL Database
```sql
CREATE DATABASE casta;
```

### 2. Configure Backend Environment
Copy `server/.env.example` to `server/.env` and update `DATABASE_URL` with your PostgreSQL credentials:
```bash
cp server/.env.example server/.env
```

### 3. Install Dependencies & Run Migrations
```bash
# Frontend
npm install

# Backend
npm --prefix server install
cd server
npx prisma generate
npx prisma migrate dev --name init
npm run db:seed
```

### 4. Start Development Servers
```bash
# Terminal 1 — Frontend (http://localhost:5173)
npm run dev

# Terminal 2 — Backend API (http://localhost:4000)
npm --prefix server run dev
```

Verify backend health at `http://localhost:4000/api/health`.

---

## Documentation
- [Product Requirements Document (PRD)](docs/PRD.md)
- [Application Flow & Sequence Diagrams](docs/APP_FLOW.md)
- [Frontend & Backend Tech Stack](docs/TECH_STACK.md)
- [Staged Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [Architecture & 3D Pipeline](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)

---

## Project Roadmap
- [x] Stage 1 — Photorealistic Walnut river table & dark studio stage
- [x] Stage 2 — Frosted step UI, sliding pill, staggered cards, GSAP camera choreography
- [x] Stage 3 — All shapes, 7 CC0 woods, 6 rivers, 6 leg styles, 4 rooms & GPU circle reveals
- [x] Stage 4 — Warm off-white editorial Summary screen & 1.4 s wipe
- [x] Stage 5 — Texture preloader, mobile DPR cap (`1.5`), responsive touch UX
- [x] Stage 6 — Fastify + Prisma + PostgreSQL + Redis backend scaffold & health check
- [x] Stage 7 — User authentication, Redis refresh rotation & RBAC guards
- [ ] Stage 8 — Live quote submission, PNG snapshot upload & shareable designs
- [ ] Stage 9 — Protected Admin Studio Dashboard (`/admin`)
- [ ] Stage 10 — Customer portal & Redis/BullMQ email notifications
