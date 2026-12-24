import type { AccountCapabilities, SocialProvider } from "@social/core";

export type ProviderOperationOutcome =
  | "success"
  | "unsupported"
  | "permission_required"
  | "app_review_required"
  | "rate_limited"
  | "temporary_error"
  | "permanent_error";

export interface ProviderResult<T = unknown> {
  outcome: ProviderOperationOutcome;
  data?: T;
  message?: string;
  retryAfterSeconds?: number;
}

export interface PublishPayload {
  providerAccountId: string;
  caption: string;
  mediaUrls: string[];
  mediaType: "image" | "video" | "carousel" | "reel" | "story";
}

export interface SocialProviderAdapter {
  readonly provider: SocialProvider;
  readonly apiVersion: string;
  discoverCapabilities(accessToken: string, accountType: string): Promise<AccountCapabilities>;
  publishPost(accessToken: string, payload: PublishPayload): Promise<ProviderResult<{ externalPostId: string }>>;
  verifyWebhookSignature(rawBody: string, signatureHeader: string | null, secret: string): boolean;
}

export function buildUnverifiedCapabilities(reason: string): AccountCapabilities {
  const checkedAt = new Date().toISOString();
  const item = {
    supported: false,
    status: "permission_required" as const,
    reason,
    checkedAt,
  };
  return {
    canPublishImage: item,
    canPublishVideo: item,
    canPublishReel: item,
    canPublishStory: {
      supported: false,
      status: "app_review_required",
      reason: "Stories publishing requires eligible Professional account and approved Meta permissions.",
      checkedAt,
    },
    canReadComments: item,
    canReplyComments: item,
    canReadMessages: item,
    canSendMessages: item,
    canReadInsights: item,
  };
}
