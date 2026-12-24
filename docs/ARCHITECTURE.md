# Social by Aispace — Architecture Overview

> **Product:** Social by Aispace  
> **Future production URL:** `https://social.aispace.co.in` *(configured via `NEXT_PUBLIC_APP_URL`)*  
> **Tagline:** Create. Publish. Engage. Convert.

---

## 1. Monorepo Shape (Modular Monolith)

```text
social.aispace.co.in/
├── apps/
│   ├── web/            # Next.js 15 App Router, API routes, webhooks, glass UI
│   └── worker/         # Persistent Node worker (idempotent queue, retries, health)
├── packages/
│   ├── core/           # RBAC, Zod schemas, media validation, queue, automation, billing, server-only crypto
│   ├── db/             # Firestore collection paths, security rules (firestore.rules, storage.rules)
│   └── providers/      # SocialProviderAdapter + Meta Graph API v27.0 adapter
└── docs/               # Architecture, Meta setup, multi-platform OAuth, production readiness
```

## 2. Backend & Security Model
- **Database & Auth:** **Firebase** (`social-8fb3d`) — Auth (Email/Password + Google), Firestore (`(default)` live with deployed `firestore.rules`), Storage rules ready at `packages/db/storage.rules`.
- **Server-Verified Operations:** `firebase-admin` in `apps/web/src/lib/firebase-admin.ts` verifies every caller's Bearer ID token (`verifyIdToken(..., true)`).
- **3-Tier Multi-Tenant SaaS:**
  - `superadmin` — Aispace platform controls & custom claim management (`POST /api/admin/claims`).
  - `agency_admin` — Digital marketers managing multiple isolated client brands.
  - `client_owner` / `client_approver` — Business owners scoped strictly to assigned `brandIds`.
- **Secrets Isolation:** `crypto.ts` is exported strictly via `@social/core/crypto` so `node:crypto` and server secrets never enter browser bundles. OAuth tokens live exclusively in `organizations/{orgId}/socialTokens` (denied to all clients in `firestore.rules`).

## 3. Core API Routes
- `GET /api/health` — Live Firebase client + Admin SDK + Meta configuration status.
- `GET /api/org/bootstrap` — Protected tenant creation/fetch (requires Bearer ID token).
- `POST /api/admin/claims` — Superadmin-only custom claims assignment.
- `GET /api/meta/oauth/start` & `callback` — Instagram Login & Facebook Login OAuth (`v27.0`).
- `GET / POST /api/meta/webhook` — Challenge verification + HMAC-SHA256 validation + event deduplication.
- `GET /api/oauth/start` & `callback` — Official OAuth flows for LinkedIn, YouTube, and X (PKCE).
- `POST /api/ai/generate` — Grounded AI copy generation (EN/TE/HI) with safe fallback.
- `POST /api/ai/daily-ideas` — Daily poster/reel research (Tavily live search + India seasonal calendar fallback).
- `GET /api/queue/status` — Worker queue mode, retry policy, and idempotency format.
- `POST /api/billing/razorpay/webhook` — HMAC-SHA256 verified Razorpay webhook endpoint.

## 4. Non-Negotiable Safeguards
1. Never fake an integration or mix demo data with live accounts.
2. Approval safety lock: Daily Auto-Pilot holds content in `pending_approval` until a human approves.
3. Manual publishing fallback (`Copy caption` + `Mark manually published`) whenever an API cannot auto-publish.
4. Automation engine escalates sensitive/refund/legal/medical keywords directly to humans.
