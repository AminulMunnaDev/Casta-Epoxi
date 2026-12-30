# Casta Architecture

## Directory Structure

```text
├── public/
│   ├── hdri/studio.hdr                # CC0 Poly Haven studio_small_09 softbox HDRI
│   └── textures/wood/<species>/       # CC0 Poly Haven PBR sets (diff, rough, nor_gl)
├── src/
│   ├── components/
│   │   ├── TopBar.tsx                 # Frosted glass header + GSAP sliding tab pill
│   │   ├── OptionDock.tsx             # Staggered flat option cards + wheel/swipe stepping
│   │   ├── SummaryScreen.tsx          # Warm #F6F5F2 editorial summary + 1.4s wipe
│   │   └── StudioLoader.tsx           # Minimal asset preloader (drei useProgress)
│   ├── data/options.ts                # Step presets, camera targets, swatches & labels
│   ├── hooks/useReducedMotion.ts      # Reactive prefers-reduced-motion hook
│   ├── scene/
│   │   ├── StudioStage.tsx            # R3F Canvas, cyclorama, HDRI, lights, shadows
│   │   ├── CameraRig.tsx              # GSAP 1.2s camera/target tween + drag cancel
│   │   ├── WalnutRiverTable.tsx       # Multi-material tabletop + GPU reveal orchestration
│   │   ├── tableGeometry.ts           # Parametric slab, live-edge, bevel & river builder
│   │   ├── TableLegs.tsx              # 6 bevelled steel leg assemblies + C-channel
│   │   ├── revealShader.ts            # onBeforeCompile expanding-circle GPU shader
│   │   └── proceduralTextures.ts      # End-grain growth rings & pearl mica swirl maps
│   └── types/table.ts                 # Shared TableConfig domain types
├── server/
│   ├── prisma/
│   │   ├── schema.prisma              # PostgreSQL schema (User, Quote, SavedDesign, QuoteEvent)
│   │   └── seed.ts                    # Initial ADMIN account seeder
│   └── src/
│       ├── index.ts                   # Fastify server, CORS, JWT, cookies, rate-limit, health
│       ├── lib/prisma.ts              # PrismaClient singleton
│       ├── lib/redis.ts               # ioredis singleton
│       ├── lib/password.ts            # Node crypto.scrypt hashing + timingSafeEqual
│       ├── lib/auth.ts                # Redis refresh sessions, cookies & RBAC guards
│       └── routes/auth.ts             # /api/auth/* endpoints
└── docs/
    ├── ARCHITECTURE.md
    └── API.md
```

---

## 3D Rendering Pipeline

1. **Parametric Band Partitioning (`src/scene/tableGeometry.ts`)**:
   - The outer tabletop contour (`Rectangle`, `Rounded`, `Oval`, `Round`) is sampled along `X` (cosine-spaced on curved shapes for smooth edges).
   - Each river style partitions `[-outerHalfZ(x), +outerHalfZ(x)]` into separate wood and epoxy bands, clamped to the outer contour.
   - Wood slabs use 3 material groups: top/bottom face grain (`0`), sculpted side walls (`1`), and cut end-grain caps (`2`).
   - Epoxy volumes mate seamlessly inside the live-edge contour (`MeshPhysicalMaterial` with `transmission`, `ior: 1.54`, `attenuationColor`, `clearcoat: 1.0`), enclosing two undulating 3D pearl-swirl ribbon meshes for real depth parallax.
2. **GPU Expanding-Circle Reveal (`src/scene/revealShader.ts`)**:
   - Uses `material.onBeforeCompile` to inject world-space `vRevealXZ` and `uRevealRadius` uniforms into the persistent wood and epoxy `MeshPhysicalMaterial` instances.
   - Changing wood species or resin color animates `uRevealRadius` via GSAP (`power3.inOut`) with zero mid-frame geometry rebuilds.
3. **Performance**:
   - All 7 wood PBR sets preload behind `StudioLoader`.
   - Mobile/coarse-pointer devices cap DPR to `[1, 1.5]`, shadow maps to `1024`, and `ContactShadows` to `256`.

---

## Texture & HDRI Attribution (CC0)
All wood PBR maps and the studio softbox HDRI are CC0 assets from [Poly Haven](https://polyhaven.com/):
- Walnut: `american_walnut_veneer`
- Oak: `oak_veneer_01`
- Olive: `olive_veneer`
- Teak: `teak_veneer`
- Maple: `white_maple_veneer`
- Mahogany: `sapele_veneer`
- Ebony: `flamed_black_veneer`
- Studio HDRI: `studio_small_09`

---

## Backend Data Model (PostgreSQL)

- **`users`**: Authenticated accounts (`CUSTOMER` and `ADMIN` roles).
- **`quotes`**: Submitted bespoke table quote requests with unique `quote_number`, full `TableConfig` (`JSONB`), 3D `snapshot_url`, workflow `status`, optional `quoted_price_cents`, and `admin_notes`.
- **`saved_designs`**: Shareable or account-saved table configurations keyed by `share_slug`.
- **`quote_events`**: Audit log recording status transitions, pricing updates, and admin actions.
