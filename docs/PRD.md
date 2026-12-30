# Product Requirements Document (PRD) — Casta

## 1. Product Vision
**Casta** is a photorealistic 3D web studio where customers design bespoke epoxy resin dining tables in real time, preview natural hardwood grain and translucent resin depth from every angle (including underneath), and submit structured quote requests directly to the workshop—backed by a studio admin dashboard to review, price, and manage orders.

---

## 2. Target Users & Personas

| Persona | Goals | Key Pain Points Solved |
| --- | --- | --- |
| **Homeowner / Interior Designer (Customer)** | Visualize exact table size, wood species, resin tint, and leg frame before committing to a \$3,000–\$12,000+ custom piece. | Guessing how wood + resin look together; sending vague WhatsApp/email descriptions. |
| **Workshop Owner / Sales Lead (Admin)** | Receive complete, unambiguous specs + 3D visual proof, price quickly, and track production status. | Endless back-and-forth clarifying dimensions, edge style, river width, and leg inset. |

---

## 3. Core Functional Requirements

### 3.1 3D Configurator (Frontend)
- **Full-screen studio stage** with 36° FOV camera, damped 360° `OrbitControls` (including underneath), and smooth zoom.
- **6 guided steps**: `Size & shape` → `Wood` → `Epoxy` → `Legs` → `Room` → `Summary`.
- **Complete customization options**:
  - **Size & shape**: `Rectangle`, `Rounded`, `Oval`, `Round`; Length/Diameter (`100–320 cm`), Width (`60–140 cm`), Thickness (`2–10 cm`), Height (`65–110 cm`).
  - **Wood**: 7 CC0 wood species (`Walnut`, `Oak`, `Olive`, `Teak`, `Maple`, `Mahogany`, `Ebony`), Surface finish (`Matte`, `Satin`, `Gloss`), Edge (`Live edge`, `Straight`, `Bevelled`).
  - **Epoxy**: 6 river styles (`Wavy river`, `Straight river`, `Two rivers`, `Epoxy edges`, `Full epoxy`, `No epoxy`), River width (`5–60%`), Resin color (8 presets + custom color picker), Opacity/Color strength (`25–100%`), Pearl swirl (`0–100%`).
  - **Legs**: 6 bevelled styles (`U frame`, `X frame`, `A frame`, `Four posts`, `Angled pins`, `Pedestal`), Color (5 presets + custom picker), Leg thickness (`2–12 cm`), End inset (`8–50 cm`).
  - **Room**: 4 lighting & cyclorama presets (`Studio`, `White`, `Dark`, `Warm`).
- **Editorial Summary Screen**:
  - Warm off-white (`#F6F5F2`) screen wiping in from the right (`1.4 s`).
  - Live 3D PNG snapshot, complete spec grid with swatches (click any card to jump back and edit), copyable specification, and live quote submission form.
- **Shareable Design Links**: Save a configuration and open it via `?design=<slug>`.

### 3.2 Authentication & User Accounts
- **Guest-friendly quotes**: Customers can submit a quote without creating an account.
- **Registered Customers (`CUSTOMER`)**: Register/login with email & password, save multiple designs, view submitted quotes and live status updates.
- **Studio Admins (`ADMIN`)**: Role-gated access to `/admin` dashboard; cannot be self-assigned via public registration.

### 3.3 Admin Studio Dashboard (`/admin`)
- KPI overview: New quotes, Pending review, Quoted value, In production.
- Filterable & searchable quotes table (by status, wood species, quote number, customer name).
- Quote detail drawer: high-res 3D snapshot, full specs, internal workshop notes, quoted price entry, status workflow (`NEW` → `REVIEWED` → `QUOTED` → `IN_PRODUCTION` → `COMPLETED` / `CANCELLED`), audit event log, and one-click **"Open in 3D Studio"**.

---

## 4. Non-Functional Requirements
- **Visual Realism**: Separate wood & epoxy 3D meshes, real CC0 PBR wood maps (diffuse, roughness, normal), physical epoxy transmission/attenuation/clearcoat, 3D suspended pearl swirls, softbox HDRI, `ACESFilmicToneMapping`, and grounded `ContactShadows`.
- **Performance**: Steady 60fps desktop & mobile; GPU shader uniform for expanding-circle reveals (no mid-frame geometry rebuilds); asset preloader; DPR capped at `1.5` on mobile/coarse-pointer devices.
- **Motion & Accessibility**: GSAP `power3.inOut` / `expo.out` curves, immediate camera tween cancel on user drag, 1-deep click queue (no lost clicks), keyboard arrow navigation, and full `prefers-reduced-motion` support.
- **Security**: `scrypt` password hashing, short-lived JWT access tokens (`15m`), `HttpOnly` `SameSite=Lax` refresh cookies rotated & revocable in Redis, Zod input validation, and Redis-backed rate limiting on auth and quote endpoints.

---

## 5. Success Metrics
- Time from landing to submitted quote (`< 3 minutes` median).
- Quote completion rate from Summary screen.
- Zero lost or ambiguous specification fields on workshop handoff.
- Mobile Lighthouse / WebGL interaction smoothness (`>= 50–60 fps` on modern phones).
