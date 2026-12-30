# Application Flow — Casta

## 1. End-to-End Customer & Admin Journey

```mermaid
flowchart TD
    A[Customer lands on Casta 3D Studio] --> B[StudioLoader preloads 7 CC0 Wood PBR sets + HDRI]
    B --> C[Step 1: Size & Shape - Top Camera View]
    C --> D[Step 2: Wood Species, Finish & Edge - Close-up Camera + GPU Circle Reveal]
    D --> E[Step 3: Epoxy River, Color, Opacity & Swirl - River Close-up + GPU Circle Reveal]
    E --> F[Step 4: Legs Style, Finish, Thickness & Inset - Low-Angle Camera]
    F --> G[Step 5: Room Mood - Hero 3/4 Camera]
    G --> H[Step 6: Editorial Summary Screen - 1.4s Right-to-Left Wipe]

    H --> I{Customer Action}
    I -->|Click any Spec Card| C
    I -->|Share Design| J[POST /api/designs -> Shareable ?design=slug URL]
    I -->|Copy Spec| K[Copy formatted text to Clipboard]
    I -->|Submit Quote| L[POST /api/quotes with TableConfig + PNG Snapshot]

    L --> M[(PostgreSQL: quotes + quote_events)]
    L --> N[Redis Notification Queue -> Workshop Email]
    M --> O[Admin logs into /admin Dashboard]
    O --> P[Review 3D Snapshot & Full Specs]
    P --> Q[Set Quoted Price & Update Status -> QUOTED / IN_PRODUCTION]
    Q --> R[Audit logged in quote_events + Customer notified]
```

---

## 2. 3D Configurator Interaction & Motion Flow

```mermaid
sequenceDiagram
    participant U as Customer
    participant UI as TopBar / OptionDock
    participant Q as 1-Deep Action Queue
    participant CAM as CameraRig (GSAP)
    participant GL as Three.js / R3F Scene

    U->>UI: Click Step Tab / Next Step
    UI->>Q: requestStep(target)
    alt Camera transition in progress
        Q-->>Q: Store target in queuedStepRef
    else Idle
        Q->>CAM: Animate camera.position + controls.target (1.2s power3.inOut)
        Q->>UI: Slide TopBar pill (0.55s) + Stagger cards (0.08s expo.out)
    end

    opt User drags canvas mid-tween
        U->>CAM: OrbitControls 'start'
        CAM->>CAM: gsap.killTweensOf() immediately
        CAM->>Q: onCameraMoveDone() -> flush queued step if any
    end

    U->>UI: Change Wood Species or Resin Color
    UI->>GL: Update material maps + animate uRevealRadius (0.62–0.68s)
    GL-->>U: Expanding circular wavefront on GPU (zero geometry rebuild)
```

---

## 3. Authentication & Token Rotation Flow (PostgreSQL + Redis)

```mermaid
sequenceDiagram
    participant B as Browser (React)
    participant API as Fastify API
    participant PG as PostgreSQL (Prisma)
    participant R as Redis

    B->>API: POST /api/auth/login { email, password }
    API->>R: Check IP rate limit (15/min)
    API->>PG: Find user by email + verify scrypt hash
    API->>R: SET refresh:<token> = userId (EX 7d)
    API-->>B: 200 { accessToken (15m JWT), user } + Set-Cookie: casta_refresh (HttpOnly)

    B->>API: GET /api/admin/quotes (Authorization: Bearer accessToken)
    API->>API: requireAdmin() verifies JWT + role === ADMIN
    API-->>B: 200 { quotes, stats }

    Note over B,API: When 15m Access Token expires
    B->>API: POST /api/auth/refresh (Cookie: casta_refresh)
    API->>R: GET & DEL refresh:<oldToken> (Single-use rotation)
    API->>R: SET refresh:<newToken> = userId (EX 7d)
    API-->>B: 200 { newAccessToken, user } + Set-Cookie: casta_refresh (new)

    Note over B,API: On Logout
    B->>API: POST /api/auth/logout
    API->>R: DEL refresh:<token>
    API-->>B: 200 { ok: true } + Clear-Cookie
```
