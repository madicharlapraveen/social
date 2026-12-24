# Design System Rules — Social by Aispace (Figma MCP Integration)

> **Product:** Social by Aispace (`https://social.aispace.co.in`)  
> **Scope:** `apps/web` (Next.js 15 App Router, React 19, Tailwind CSS v4)

---

## 1. Token Definitions

- **Location:** [apps/web/src/app/globals.css](file:///e:/Praveen/social.aispace.co.in/apps/web/src/app/globals.css)
- **Format:** CSS Custom Properties under `:root` (default **Light Frost Glass**) and `:root[data-theme="dark"]` (**Midnight Cyber Glass**).
- **Transformation pipeline:** Native CSS variables consumed directly inside Tailwind v4 arbitrary values (`text-[var(--text-primary)]`, `bg-[var(--bg-canvas)]`) and semantic utility classes (`.glass-panel`, `.glass-card`, `.glass-subtle`, `.brand-gradient-btn`). No Style Dictionary / Sass build step.

```css
:root {
  --bg-canvas: #eef1fb;
  --glass-bg: rgba(255, 255, 255, 0.76);
  --glass-bg-strong: rgba(255, 255, 255, 0.92);
  --glass-bg-muted: rgba(244, 246, 253, 0.74);
  --glass-border: rgba(30, 41, 59, 0.08);
  --glass-highlight: rgba(255, 255, 255, 0.94);
  --text-primary: #121826;
  --text-secondary: #4e5970;
  --text-muted: #727d96;
  --accent-indigo: #5b46e8;
  --accent-indigo-hover: #4935d4;
  --accent-magenta: #e1268c;
  --accent-sky: #2563eb;
  --accent-emerald: #10b981;
  --accent-amber: #f59e0b;
  --success: #137a54;
  --warning: #a16207;
  --danger: #b42337;
}
```

### Typography Tokens
- **Location:** [apps/web/src/app/layout.tsx](file:///e:/Praveen/social.aispace.co.in/apps/web/src/app/layout.tsx)
- **Fonts loaded via `next/font/google`:**
  - UI Sans: `Plus Jakarta Sans` (`--font-sans`, weights `400`, `500`, `600`)
  - Mono / Figures / Keys: `JetBrains Mono` (`--font-mono`, weights `400`, `500`)
- **Rules:**
  - Always apply `tabular-nums` on KPI counts, timestamps, prices, and table figures.
  - `text-wrap: balance` on `h1–h3`; `text-wrap: pretty` on `p`.
  - Global `2px` `:focus-visible` ring (`outline: 2px solid var(--accent-indigo); outline-offset: 2px`).
  - Full `@media (prefers-reduced-motion: reduce)` safeguard in `globals.css`.

---

## 2. Component Library

- **Location:** `apps/web/src/components/`
- **Architecture:** Feature-oriented React client components (`"use client"` where interactive) composed inside one responsive frosted-glass shell (`social-shell.tsx`). No Storybook installed yet.
- **Core Components:**
  - `social-shell.tsx` — App shell, sidebar, top bar, theme toggle, brand switcher, Calendar DnD, Inbox 3-column view, Accounts capability matrix, modals, Escape key handler, `role="status"` live region.
  - `poster-studio.tsx` — 3-column editable layered canvas editor (auto-stamps Brand Kit colors & footer, exports exact 2026 PNG sizes).
  - `brand-kit-view.tsx` — Logo, fixed footer, colors, approved facts, forbidden claims, and reference posters gallery.
  - `daily-autopilot-view.tsx` — Daily AI trend ideas + approval safety lock.
  - `post-composer.tsx` — Multi-platform composer (`Instagram`, `Facebook`, `LinkedIn`, `X`, `YouTube`), one-click "Post to all platforms", 2026 image dimension presets + HTML5 Canvas PNG resizer.
  - `media-library-view.tsx` — Folder rail, storage quota bar, MIME/size/SHA-256 validation, bulk select & usage-delete protection.
  - `automations-view.tsx` — 1-click automation template cards + live Safety & guardrail tester.
  - `leads-view.tsx` — Colored top-bar Kanban Pipeline (`New → Qualified → Contacted → Follow-up → Converted`), Table toggle, CSV export.
  - `queue-view.tsx` — Idempotent publishing queue monitor & backoff retry simulator.
  - `analytics-view.tsx` — Honest Meta `v27.0` **Media Views** & **Unique Viewers** cards + CSV report export.
  - `billing-team-view.tsx` — RBAC role matrix + pilot plan catalog (Razorpay webhook ready).
  - `saas-panels-view.tsx` — 3-tier role preview (`Superadmin`, `Admin (Marketer)`, `Business Owner`).
  - `connect-wizard-modal.tsx` — 5-platform official OAuth stepper (`Instagram`, `Facebook`, `LinkedIn`, `YouTube`, `X`).
  - `firebase-auth-modal.tsx` — Firebase Email/Password & Google Sign-In dialog.
  - `platform-icon.tsx` — Official-style vector brand marks.

---

## 3. Frameworks & Libraries

- **UI Framework:** React `19.0.0`, Next.js `15.5.31` (App Router, Turbopack in dev)
- **Language:** TypeScript `5.7.3` (`strict: true`, `noUncheckedIndexedAccess: true`, `forceConsistentCasingInFileNames: true`)
- **Styling:** Tailwind CSS `v4.0.14` via `@tailwindcss/postcss`
- **Icons:** `lucide-react` `0.475.0` + custom inline SVG brand marks (`platform-icon.tsx`)
- **Validation:** `zod` `3.24.2` shared across browser, API routes, and worker
- **Backend / Auth / DB:** `firebase` (client) + `firebase-admin` (server-only verification) + `@social/worker`
- **Build & Workspaces:** `npm` workspaces (`apps/*`, `packages/*`)

---

## 4. Asset Management

- **App Icon:** `apps/web/src/app/icon.svg` (inline vector favicon, served statically by Next.js App Router).
- **User Media:** Validated via `@social/core` (`validateMediaFile` — JPG/PNG/WEBP ≤ 25 MB, MP3/WAV ≤ 30 MB, MP4/MOV ≤ 100 MB).
- **Storage Paths:** Tenant-isolated path `organizations/{orgId}/media/{timestamp}-{file}` matching `packages/db/storage.rules` (`apps/web/src/lib/firebase-storage.ts`).
- **Poster Exports:** Rendered client-side via HTML5 Canvas at exact 2026 pixel dimensions (`1080×1440`, `1080×1350`, `1080×1080`, `1080×1920`, `1200×627`, `1280×720`).

---

## 5. Icon System

- **UI Icons:** `lucide-react` imported directly by name; standard size `h-4 w-4` (`16px`) inside navigation/buttons, `h-3.5 w-3.5` inside compact controls.
- **Social Brand Icons:** [apps/web/src/components/platform-icon.tsx](file:///e:/Praveen/social.aispace.co.in/apps/web/src/components/platform-icon.tsx) exporting `<PlatformIcon platform="..." className="..." />` for `Instagram`, `Facebook`, `LinkedIn`, `X`, and `YouTube`.
- **Convention:** No emojis used as UI icons. Status always pairs color with text or icon (WCAG 1.4.1).

---

## 6. Styling Approach

- **Methodology:** Tailwind CSS v4 utilities paired with 4 semantic glass surface classes in `globals.css` (`.glass-panel`, `.glass-card`, `.glass-subtle`, `.brand-gradient-btn`).
- **Prefix order:** `-webkit-backdrop-filter` always precedes `backdrop-filter`.
- **Theming:** Switch themes via `document.documentElement.dataset.theme = "light" | "dark"`.
- **Responsiveness:** Desktop-first agency shell (`max-w-[1520px]`, `252px` sidebar on `lg+`, slide-over drawer below `lg`, fluid grids across `sm/md/lg/xl`).

---

## 7. Project Structure

```text
social.aispace.co.in/
├── apps/
│   ├── web/src/
│   │   ├── app/
│   │   │   ├── api/            # Server-only route handlers (health, org, admin, ai, meta, oauth, queue, billing)
│   │   │   ├── globals.css     # Design tokens & glass surface utilities
│   │   │   ├── icon.svg        # Brand favicon
│   │   │   ├── layout.tsx      # Root layout & Google Fonts
│   │   │   └── page.tsx        # Server entry passing env readiness to SocialShell
│   │   ├── components/         # Feature modules & modals
│   │   └── lib/                # firebase-client, firebase-admin, firebase-storage, types, preview fixtures
│   └── worker/src/index.ts     # Persistent Node worker runner & /health endpoint
├── packages/
│   ├── core/src/               # Browser-safe domain logic + server-only @social/core/crypto
│   ├── db/                     # Firestore paths, firestore.rules, storage.rules
│   └── providers/src/          # SocialProviderAdapter + Meta Graph API v27.0 adapter
└── docs/                       # Architecture, Design System Rules, Meta & OAuth setup, Production Readiness
```

### Figma MCP Integration Rules
1. Always map Figma variables to existing `--*` CSS custom properties in `globals.css` before introducing new colors.
2. Reuse `.glass-panel` / `.glass-card` and `lucide-react` icons — never hardcode raw hex values or add duplicate icon packs.
3. Preserve `tabular-nums`, `:focus-visible`, `prefers-reduced-motion`, and `role="dialog"` accessibility guarantees on every newly generated component.
