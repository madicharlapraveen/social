# Production Readiness Checklist — Social by Aispace

> **Target domain:** `https://social.aispace.co.in` *(configured via `NEXT_PUBLIC_APP_URL`)*  
> **Backend:** Firebase (Auth + Firestore + Storage) + Node Worker (`apps/worker`)  
> **Social APIs:** Meta Graph API `v27.0` (Instagram Professional & Facebook Pages)

---

## 1. Completed Security & Architecture Controls
- [x] Server-only secrets isolated (`@social/core/crypto` separated from browser barrel).
- [x] AES-256-GCM OAuth token encryption helper ready (`@social/core/crypto`).
- [x] Multi-tenant Firestore & Storage security rules drafted (`packages/db/firestore.rules`, `packages/db/storage.rules`).
- [x] Server-side RBAC permissions for 7 roles (`owner` → `viewer`).
- [x] Meta OAuth CSRF `state` validation (`HttpOnly`, `SameSite=Lax`, timing-safe).
- [x] Meta webhook challenge + HMAC-SHA256 signature verification (`X-Hub-Signature-256`).
- [x] Razorpay webhook HMAC-SHA256 signature verification (`x-razorpay-signature`).
- [x] Idempotent publishing queue keys + exponential backoff + permanent/transient error classification.
- [x] Sensitive-term escalation & opt-out suppression in automation rule engine.
- [x] Zero fabricated metrics on Analytics or Accounts screens.

## 2. Pending Before Public Commercial Launch
- [ ] Create Firebase project and populate `NEXT_PUBLIC_FIREBASE_*` + Admin SDK env vars in hosting secret manager.
- [ ] Deploy `packages/db/firestore.rules` and `packages/db/storage.rules` and run two-org tenant isolation tests against live Firebase Emulator.
- [ ] Configure Meta App Dashboard (`META_APP_ID`, `META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN`, `META_WEBHOOK_APP_SECRET`) and complete App Review for Advanced Access.
- [ ] Configure `OPENAI_API_KEY` and enforce server-side AI credit deduction via `checkPlanLimit`.
- [ ] Configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` and test subscription lifecycle webhooks.
- [ ] Deploy `apps/web` to Vercel and `apps/worker` to Railway/Render, then attach custom domain `social.aispace.co.in` with SSL.
- [ ] Publish Privacy Policy and Terms of Service reviewed for applicable Indian law (DPDP Act).
