import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { AccountCapabilities } from "@social/core";
import {
  buildUnverifiedCapabilities,
  type ProviderResult,
  type PublishPayload,
  type SocialProviderAdapter,
} from "./types.js";

export type MetaLoginMode = "instagram_login" | "facebook_login";

export const INSTAGRAM_LOGIN_SCOPES = [
  "instagram_business_basic",
  "instagram_business_content_publish",
  "instagram_business_manage_comments",
  "instagram_business_manage_messages",
] as const;

export const FACEBOOK_LOGIN_SCOPES = [
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_posts",
  "pages_manage_metadata",
  "pages_messaging",
  "instagram_basic",
  "instagram_content_publish",
  "instagram_manage_comments",
  "instagram_manage_messages",
] as const;

export interface NormalizedMetaWebhookEvent {
  provider: "instagram" | "facebook";
  dedupeKey: string;
  eventType: "comment" | "message" | "unknown";
  accountId: string;
  externalEventId: string;
  occurredAt: string;
  textPreview?: string;
}

/**
 * Meta Graph API v27.0 adapter (Instagram Professional & Facebook Pages).
 * Honest by default: never fakes a published result when credentials or
 * Meta App Review scopes are missing.
 */
export class MetaGraphAdapter implements SocialProviderAdapter {
  readonly provider = "instagram" as const;
  readonly apiVersion: string;

  constructor(apiVersion = process.env.META_GRAPH_API_VERSION || "v27.0") {
    this.apiVersion = apiVersion;
  }

  buildOAuthUrl(params: {
    mode: MetaLoginMode;
    appId: string;
    redirectUri: string;
    state: string;
  }): string {
    const scopes =
      params.mode === "instagram_login" ? INSTAGRAM_LOGIN_SCOPES : FACEBOOK_LOGIN_SCOPES;
    const base =
      params.mode === "instagram_login"
        ? "https://www.instagram.com/oauth/authorize"
        : `https://www.facebook.com/${this.apiVersion}/dialog/oauth`;

    const url = new URL(base);
    url.searchParams.set("client_id", params.appId);
    url.searchParams.set("redirect_uri", params.redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", scopes.join(","));
    url.searchParams.set("state", params.state);
    return url.toString();
  }

  verifyWebhookChallenge(params: {
    mode: string | null;
    verifyToken: string | null;
    challenge: string | null;
    expectedToken: string;
  }): string | null {
    if (!expectedTokenSafe(params.expectedToken)) return null;
    if (params.mode !== "subscribe" || !params.verifyToken || !params.challenge) return null;
    const a = Buffer.from(params.verifyToken, "utf8");
    const b = Buffer.from(params.expectedToken, "utf8");
    if (a.length !== b.length) return null;
    return timingSafeEqual(a, b) ? params.challenge : null;
  }

  normalizeWebhookPayload(rawPayload: unknown): NormalizedMetaWebhookEvent[] {
    if (!rawPayload || typeof rawPayload !== "object") return [];
    const payload = rawPayload as {
      object?: string;
      entry?: Array<{
        id?: string;
        time?: number;
        changes?: Array<{ field?: string; value?: { id?: string; comment_id?: string; text?: string } }>;
        messaging?: Array<{
          timestamp?: number;
          message?: { mid?: string; text?: string };
        }>;
      }>;
    };

    const provider: "instagram" | "facebook" =
      payload.object === "page" ? "facebook" : "instagram";
    const events: NormalizedMetaWebhookEvent[] = [];

    for (const entry of payload.entry ?? []) {
      const accountId = entry.id ?? "unknown_account";
      const baseTime = entry.time ? new Date(entry.time).toISOString() : new Date().toISOString();

      for (const change of entry.changes ?? []) {
        const rawId = change.value?.comment_id ?? change.value?.id;
        const hashSeed = rawId ?? JSON.stringify({ accountId, field: change.field, text: change.value?.text });
        const externalEventId = rawId ?? createHash("sha256").update(hashSeed).digest("hex").slice(0, 16);
        events.push({
          provider,
          dedupeKey: `${provider}:comment:${accountId}:${externalEventId}`,
          eventType: change.field === "comments" || change.field === "feed" ? "comment" : "unknown",
          accountId,
          externalEventId,
          occurredAt: baseTime,
          textPreview: change.value?.text ? change.value.text.slice(0, 120) : undefined,
        });
      }

      for (const msg of entry.messaging ?? []) {
        const rawId = msg.message?.mid;
        const hashSeed = rawId ?? JSON.stringify({ accountId, ts: msg.timestamp, text: msg.message?.text });
        const externalEventId = rawId ?? createHash("sha256").update(hashSeed).digest("hex").slice(0, 16);
        events.push({
          provider,
          dedupeKey: `${provider}:message:${accountId}:${externalEventId}`,
          eventType: "message",
          accountId,
          externalEventId,
          occurredAt: msg.timestamp ? new Date(msg.timestamp).toISOString() : baseTime,
          textPreview: msg.message?.text ? msg.message.text.slice(0, 120) : undefined,
        });
      }
    }

    return events;
  }

  async discoverCapabilities(accessToken: string, accountType: string): Promise<AccountCapabilities> {
    if (!accessToken) {
      return buildUnverifiedCapabilities("Connect an eligible Meta account via OAuth first.");
    }
    if (accountType.toLowerCase() === "personal") {
      const checkedAt = new Date().toISOString();
      const unsupported = {
        supported: false,
        status: "unsupported" as const,
        reason: "Personal Instagram accounts are not supported by Meta publishing APIs. Switch to Business or Creator.",
        checkedAt,
      };
      return {
        canPublishImage: unsupported,
        canPublishVideo: unsupported,
        canPublishReel: unsupported,
        canPublishStory: unsupported,
        canReadComments: unsupported,
        canReplyComments: unsupported,
        canReadMessages: unsupported,
        canSendMessages: unsupported,
        canReadInsights: unsupported,
      };
    }

    return buildUnverifiedCapabilities(
      `Meta Graph API ${this.apiVersion} scopes pending verification (instagram_business_basic, instagram_business_content_publish).`
    );
  }

  async publishPost(
    accessToken: string,
    _payload: PublishPayload
  ): Promise<ProviderResult<{ externalPostId: string }>> {
    if (!accessToken || !process.env.META_APP_ID) {
      return {
        outcome: "permission_required",
        message: "Meta OAuth credentials are not configured. Use manual publishing fallback or connect Meta App in Phase 4.",
      };
    }

    return {
      outcome: "app_review_required",
      message: `Live Graph API ${this.apiVersion} publishing activates after OAuth token verification and Meta App Review.`,
    };
  }

  verifyWebhookSignature(rawBody: string, signatureHeader: string | null, secret: string): boolean {
    if (!signatureHeader || !secret || !signatureHeader.startsWith("sha256=")) {
      return false;
    }
    const expected = `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(signatureHeader, "utf8");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }
}

function expectedTokenSafe(token: string): boolean {
  return typeof token === "string" && token.trim().length > 0;
}
