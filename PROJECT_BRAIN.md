# Social by Aispace — Project Brain & Architecture Reference

> **Purpose:** Single source of truth for **Social by Aispace** (`https://social.aispace.co.in`). Read this file at the start of any future session or upgrade to understand the exact stack, security rules, pages, APIs, workflows, skills, and deployment setup.

---

## 1. Core Identity & Stack

- **Product:** Multi-tenant **WhatsApp Coexistence + Instagram Auto-DM & AI Auto-Reply SaaS** for Indian & global SMBs.
- **Monorepo Layout:**
  - `apps/web/` — Next.js 15 (`next dev` without `--turbopack` on Windows due to `@vercel/turbopack-next/internal/font/google/font`), React 19, Tailwind CSS v4.
  - `packages/core/` — Pure TypeScript domain logic (`@social/core`): RBAC, AES-256-GCM token encryption (`@social/core/crypto`), knowledge chunking, automation guardrail engine (`evaluateAutomationRule`), job queue, plan entitlements (`PLAN_CATALOG`), media validation.
  - `packages/providers/` — Official Meta Graph API adapters (`@social/providers`), webhook HMAC-SHA256 verification, OAuth URL builder.
- **Backend & Database:** **Firebase Auth + Cloud Firestore + Firebase Admin SDK** (Project ID: `social-8fb3d`, Web App ID: `1:134062686263:web:78b19f047218533447ffb2`).
  - **Strict Rule:** Firebase-only backend — **NO Supabase**.
  - **Media Storage:** Cloudflare R2 (`R2_*` env vars, presigned uploads via `/api/media/presign`).
- **AI Engine:**
  - Primary: **Gemini `gemini-3.5-flash-lite`** (`GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite` in `apps/web/.env.local`).
  - Fallback: OpenAI `gpt-4o-mini` (`OPENAI_API_KEY`) + optional FlowiseAI endpoint per workspace.
  - Multilingual training in `apps/web/src/lib/ai-reply-agent.ts`: **Telugu, Tenglish, Hindi, Hinglish, Indian English**, plus Tamil, Kannada, Malayalam, Marathi, Gujarati, Bengali, Punjabi.

---

## 2. Security, Roles & Git Boundaries

- **Super Admin (`/superadmin`):**
  - Strictly restricted server-side (`isSuperadminToken`) to **`madicharlapraveen@gmail.com`** / `role === "superadmin"`.
  - Normal users attempting `/superadmin` receive `403 Forbidden` from `/api/superadmin/*` and are redirected to `/dashboard`.
- **Encryption:** All per-org WhatsApp/Meta access tokens are encrypted at rest with AES-256-GCM using `TOKEN_ENCRYPTION_KEY` (`@social/core/crypto`) before writing to `organizations/{orgId}/channels/*`.
- **Never Commit Secrets or Reference Clones:**
  - Keep `apps/web/.env.local`, `wacrm-main/`, and `auto-dm-main/` gitignored.
  - Never print or commit `FIREBASE_PRIVATE_KEY`, `GEMINI_API_KEY`, `META_APP_SECRET`, or `TOKEN_ENCRYPTION_KEY`.
- **Client vs Server Imports:** Never import Next.js `route.ts` files into `"use client"` components (shared types/defaults belong in `src/lib/*-shared.ts`, e.g., `apps/web/src/lib/site-settings-shared.ts`).

---

## 3. UI Pages & Components (`apps/web/src/components/`)

| Route / Tab | Component | Capabilities |
| :--- | :--- | :--- |
| `/welcome` | `apps/web/src/app/welcome/page.tsx` | Public landing page, pricing (`PLAN_CATALOG`), live Firestore testimonials (`platformConfig/siteSettings`). |
| `/dashboard` → **Overview** | `overview-bento-view.tsx` | 7-card Bento dashboard: Limits, AI Credits, Active Rules, Reply Frequency, Channel Sources, Monthly Activity, Statistics, Message Routing. |
| **Inbox** | `unified-inbox-view.tsx` | Full-height 3-col Inbox (`All / WhatsApp / Instagram / Facebook`), `All / Mine / Unassigned` tabs, `Unread only` + `Lead Tag` filters, AI/Human toggle, `Export Chat` CSV, Template picker, Voice Note button, live Firestore sync (`/api/inbox/conversations` + `/api/inbox/reply`). |
| **WhatsApp** | `whatsapp-hub-view.tsx` + `whatsapp-studio-panels.tsx` | • **Setup & Automation:** Coexistence (`smb_message_echoes`) & Cloud API, Health Checklist, Operating Hours, AI Engine (`Gemini / OpenAI / Flowise`), Fallback Message.<br>• **Broadcasts:** 3-Step Campaign Studio + Live Smartphone Preview + CSV/CRM Leads + Scheduling.<br>• **Templates:** 5-Step Template Builder (Standard & Carousel, Headers, Formatting toolbar, `{{variable}}` detector, 6 button types) + Live Preview + Meta Sync.<br>• **Quick Replies:** `/shortcut` manager.<br>• **Message Logs:** Incoming/Outgoing delivery & AI audit log. |
| **Instagram AutoDM** | `instagram-autodm-view.tsx` | Comment-to-DM Campaigns, Keyword triggers, Delivery Activity + CSV export, Test Comment Simulator. |
| **Leads** | `leads-view.tsx` | Pipeline & Table views, `Groups` tab, `Custom Fields` (`field_1..N`) tab, CSV export, `Scan QR Code to Start WhatsApp Chat` modal, Firestore persistence (`/api/leads`). |
| **Bookings** | `bookings-view.tsx` | Appointment scheduling & status tracking (`/api/bookings`). |
| **Catalog** | `catalog-view.tsx` | Product catalog, search/filters, CSV import (`/api/catalog`). |
| **Orders** | `orders-view.tsx` | Order management with PhonePe / Cashfree / Razorpay / COD (`/api/orders`). |
| **Studio** | `studio-view.tsx` | 12-language local PNG poster & ad maker. |
| **Analytics** | `analytics-view.tsx` | Workflow pipeline, revenue/orders/leads/conversations metrics (`/api/analytics/summary`). |
| **Rules & Simulator** | `automations-view.tsx` | Automation rules, Visual Workflow Builder, Live Simulator (`/api/inbox/simulate`). |
| **Knowledge** | `knowledge-view.tsx` | Documents, Media, and Memory facts grounded into Gemini AI (`/api/knowledge`). |
| **Credits** | `credits-view.tsx` | Live credit balance, deduction ledger & failed-send refunds (`credits-ledger.ts`), Add Credits modal (Razorpay/Cashfree/PhonePe), Plans, Activity (`/api/credits`). |
| **Settings** | `settings-view.tsx` + `integrations-developer-panels.tsx` | `Organization`, `Channels`, `Integrations` (Google Sheets Bi-Directional Hub + Shopify + WooCommerce), `API Access` (Bearer token + Inbound Webhook Forwarding + cURL docs), `Muted contacts`, `Branding`, `Team`, `Categories`, `Scheduling`, `Test drive`. |
| `/superadmin` | `superadmin-dashboard.tsx` + `superadmin-console-tabs.tsx` | Super Admin Overview, **Vendors & Plans** (add vendor, manual plan/credit assignment, suspend, delete), **Site & Reviews** (edit `/welcome` testimonials). |
| Legal | `/privacy`, `/terms`, `/api/meta/data-deletion` | Meta App Review compliance pages & data deletion callback. |

---

## 4. Complete API Route Map (`apps/web/src/app/api/`)

- **Auth & Org:** `org/bootstrap`, `admin/claims`, `health`
- **Super Admin:** `superadmin/overview`, `superadmin/vendors`, `superadmin/site-settings`
- **WhatsApp:** `whatsapp/connect`, `whatsapp/coexistence/start`, `whatsapp/templates`, `whatsapp/broadcasts`, `whatsapp/quick-replies`, `whatsapp/logs`, `whatsapp/webhook`
- **Instagram & Meta:** `instagram/campaigns`, `instagram/activity`, `meta/oauth/start`, `meta/oauth/callback`, `meta/webhook`, `meta/data-deletion`, `oauth/start`, `oauth/callback`, `channels/status`
- **Inbox & AI:** `inbox/conversations`, `inbox/reply`, `inbox/simulate`, `ai/generate`, `ai/reply-preview`, `ai/daily-ideas`
- **CRM & Commerce:** `leads`, `bookings`, `catalog`, `orders`, `orders/[id]`, `knowledge`, `analytics/summary`, `queue/status`
- **Billing & Media:** `credits`, `billing/razorpay/webhook`, `media/presign`
- **Integrations & Store Webhooks:** `integrations`, `shopify/webhook/[orgId]`, `woocommerce/webhook/[orgId]`

---

## 5. End-to-End WhatsApp & Automation Workflows

1. **Connection & Multi-Tenant Routing:**
   - Saving `WhatsApp -> Setup & Automation` encrypts the token into `organizations/{orgId}/channels/whatsapp` and indexes `whatsappPhoneIndex/{phoneNumberId} -> { orgId }`.
   - `resolveOrgWhatsAppCredentials(orgId)` in `apps/web/src/lib/meta-sender.ts` automatically decrypts and uses each tenant's own credentials for Inbox replies, Broadcasts, AI Auto-Reply, and Shopify/WooCommerce order notifications.
2. **Inbound Webhook → Coexistence Pause → AI Auto-Reply:**
   - `POST /api/whatsapp/webhook` verifies `X-Hub-Signature-256`, resolves `targetOrgId` from `whatsappPhoneIndex/{phoneId}`, pauses AI for 30 minutes on `smb_message_echoes` (when the owner replies from their mobile app), forwards inbound payloads to Google Sheets / Inbound Webhook Forwarding if enabled, and invokes `processInboundEvent()` (`apps/web/src/lib/inbound-processor.ts`).
   - `processInboundEvent()` deduplicates (`webhookEvents`), handles `STOP` opt-outs (`suppression`), checks `aiAutoReply`, `operatingHoursEnabled`, and `humanPausedUntil`, generates a grounded Gemini reply from Catalog + Knowledge + Memory, deducts 1 credit (`credits-ledger.ts`), sends live via `sendWhatsAppText()` when `defaultMode === "controlled_auto"`, and logs to `organizations/{orgId}/messages` (for **Message Logs**).

---

## 6. Project Skills & Commands

- **Project-Local Firebase Skills (`.agents/skills/`):**
  - `firebase-basics`, `firebase-auth-basics`, `firebase-firestore`, `firestore-rules-creation`, `firebase-security-rules-auditor`, `firebase-app-hosting-basics`, `firebase-hosting-basics`, `firebase-ai-logic-basics`, `firebase-analytics`, `firebase-crashlytics`, `firebase-data-connect`, `firebase-remote-config-basics`, `firebase-ssr`, `extension-to-functions-codebase`, `xcode-project-setup`.
- **Global UI & Workflow Skills (`C:\Users\User\.gemini\config\skills\`):**
  - `unslop`, `better-colors`, `better-ui`, `better-layout`, `better-typography`, `better-accessibility`, `better-motion`, `better-writing`, `better-interface`, `ralph-loop`, `deploy-to-vercel`, `web-design-guidelines`.
- **Verification Commands:**
  - `npm test` — Runs `@social/core` (11 tests) and `@social/providers` (5 tests).
  - `npm run typecheck --workspace=@social/web` — Runs `tsc --noEmit`.
  - `npm run lint --workspace=@social/web` — Runs `next lint`.
  - `npm run dev` — Starts Next.js dev server at `http://localhost:3000` (do NOT run `next build` while `next dev` is running).

---

## 7. Hosting & Go-Live Checklist

- **GitHub Repository:** `https://github.com/madicharlapraveen/social.git` (`main` branch).
- **Firebase App Hosting:** `apphosting.yaml` & `firebase.json` configured for project `social-8fb3d` (pending Google Cloud billing account verification on `social-8fb3d`, or deploy via Vercel).
- **Meta Go-Live:** Once hosted on `https://social.aispace.co.in`, paste `https://social.aispace.co.in/api/whatsapp/webhook` and `https://social.aispace.co.in/api/meta/webhook` into the Meta Developer Portal and connect your permanent System User Token + Phone Number ID + WABA ID in **WhatsApp → Setup & Automation**.
