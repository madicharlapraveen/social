# Meta App Setup Guide — Social by Aispace

This guide configures official **Meta Graph API `v27.0`** access for **Instagram Professional** (Business/Creator) and **Facebook Pages**. Personal Instagram accounts and personal Facebook profiles are **not** supported by Meta publishing APIs.

---

## 1. Create the Meta App
1. Go to the [Meta for Developers](https://developers.facebook.com/) dashboard.
2. Create a new app (Business type / use cases for Instagram & Pages).
3. Record your **App ID** and **App Secret** (never commit them to Git).

## 2. Environment Variables (`.env.local`)
```env
META_GRAPH_API_VERSION=v27.0
META_APP_ID=
META_APP_SECRET=
META_REDIRECT_URI=http://localhost:3000/api/meta/oauth/callback
META_WEBHOOK_VERIFY_TOKEN=
META_WEBHOOK_APP_SECRET=
TOKEN_ENCRYPTION_KEY=
```
When deploying to production, update `META_REDIRECT_URI` to:
```env
META_REDIRECT_URI=https://social.aispace.co.in/api/meta/oauth/callback
```

## 3. OAuth Modes & Scopes
- **Instagram Login** (no Facebook Page required for Creator/Business accounts):
  - `instagram_business_basic`
  - `instagram_business_content_publish`
  - `instagram_business_manage_comments`
  - `instagram_business_manage_messages`
- **Facebook Login** (for brands with linked Facebook Pages):
  - `pages_show_list`
  - `pages_read_engagement`
  - `pages_manage_posts`
  - `pages_manage_metadata`
  - `pages_messaging`
  - `instagram_basic`
  - `instagram_content_publish`
  - `instagram_manage_comments`
  - `instagram_manage_messages`

## 4. Webhook Configuration
- **Callback URL:** `https://social.aispace.co.in/api/meta/webhook`
- **Verify Token:** Match `META_WEBHOOK_VERIFY_TOKEN` exactly.
- **Signature Verification:** Enabled via HMAC-SHA256 (`X-Hub-Signature-256`) using `META_WEBHOOK_APP_SECRET`.
- **Subscribed Fields:** `comments`, `messages`, `messaging_postbacks` (subject to App Review approval).

## 5. Testing Before App Review
1. Add your own Instagram Business/Creator account and Facebook Page as **Test Users / Developers** in the Meta App Dashboard.
2. Verify OAuth state round-trip via `GET /api/meta/oauth/start`.
3. Verify webhook challenge via Meta's **Verify and Save** button.
4. Keep **Manual publishing fallback** enabled for Stories or any account awaiting Advanced Access.

## 6. Security Notes
- OAuth tokens are encrypted at rest with AES-256-GCM (`@social/core/crypto`).
- Tokens live **only** in server-only storage (`organizations/{orgId}/socialTokens` blocked from browser reads in `packages/db/firestore.rules`).
- Never log raw access tokens or full private message bodies.
