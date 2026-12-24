# Connect All Social Media Platforms — One-Time Setup

**Social by Aispace** includes a guided **Connect All Social Accounts** wizard (**Accounts → Connect all platforms**) where users click **Authorize → Allow on official consent screen → Next → Done** across all 5 platforms.

> No third-party app can skip a platform's own consent screen or bypass App Review. Register each developer app **once** as the SaaS owner, add the keys below to `.env.local`, and then every customer gets a smooth one-click connect experience.

| Platform | Env Keys Needed | Callback URL | Endpoint |
| :--- | :--- | :--- | :--- |
| **Instagram** | `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI` | `/api/meta/oauth/callback` | `/api/meta/oauth/start?mode=instagram_login` |
| **Facebook Pages** | *(same Meta App)* | `/api/meta/oauth/callback` | `/api/meta/oauth/start?mode=facebook_login` |
| **LinkedIn** | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | `/api/oauth/callback?provider=linkedin` | `/api/oauth/start?provider=linkedin` |
| **YouTube (Google)** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `/api/oauth/callback?provider=youtube` | `/api/oauth/start?provider=youtube` |
| **X (Twitter)** | `X_CLIENT_ID`, `X_CLIENT_SECRET` *(PKCE enabled)* | `/api/oauth/callback?provider=x` | `/api/oauth/start?provider=x` |

## Production Domain (`social.aispace.co.in`)
When you attach your domain later, register `https://social.aispace.co.in/api/meta/oauth/callback` and `https://social.aispace.co.in/api/oauth/callback?provider=...` in each platform's developer dashboard.

## Alternative Option (Later)
If you ever want to avoid maintaining 5 separate developer apps and App Reviews, official unified OAuth aggregators can plug into `packages/providers` behind the same `SocialProviderAdapter` interface.
