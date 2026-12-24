import { z } from "zod";

export const CapabilityStatusSchema = z.enum([
  "available",
  "permission_required",
  "app_review_required",
  "unsupported",
  "temporary_error",
]);
export type CapabilityStatus = z.infer<typeof CapabilityStatusSchema>;

export const CapabilityItemSchema = z.object({
  supported: z.boolean(),
  status: CapabilityStatusSchema,
  reason: z.string(),
  checkedAt: z.string().datetime(),
});
export type CapabilityItem = z.infer<typeof CapabilityItemSchema>;

export const AccountCapabilitiesSchema = z.object({
  canPublishImage: CapabilityItemSchema,
  canPublishVideo: CapabilityItemSchema,
  canPublishReel: CapabilityItemSchema,
  canPublishStory: CapabilityItemSchema,
  canReadComments: CapabilityItemSchema,
  canReplyComments: CapabilityItemSchema,
  canReadMessages: CapabilityItemSchema,
  canSendMessages: CapabilityItemSchema,
  canReadInsights: CapabilityItemSchema,
});
export type AccountCapabilities = z.infer<typeof AccountCapabilitiesSchema>;

export const SocialProviderSchema = z.enum([
  "instagram",
  "facebook",
  "linkedin",
  "youtube",
  "x",
  "threads",
  "mock",
]);
export type SocialProvider = z.infer<typeof SocialProviderSchema>;

export const PostStatusSchema = z.enum([
  "draft",
  "pending_approval",
  "changes_requested",
  "approved",
  "scheduled",
  "queued",
  "publishing",
  "partially_published",
  "published",
  "failed",
  "cancelled",
]);
export type PostStatus = z.infer<typeof PostStatusSchema>;

export const PlatformPostStatusSchema = z.enum([
  "draft",
  "scheduled",
  "queued",
  "publishing",
  "published",
  "failed",
  "unsupported",
  "permission_required",
  "manual_publish_required",
  "cancelled",
]);
export type PlatformPostStatus = z.infer<typeof PlatformPostStatusSchema>;

export const LeadStageSchema = z.enum([
  "new",
  "qualified",
  "contacted",
  "follow_up",
  "converted",
  "lost",
]);
export type LeadStage = z.infer<typeof LeadStageSchema>;

export const CreateBrandSchema = z.object({
  name: z.string().min(2).max(80),
  industry: z.string().min(2).max(80),
  website: z.string().url().optional().or(z.literal("")),
  tone: z.string().max(120).optional(),
  languages: z.array(z.enum(["en", "te", "hi"])).min(1).default(["en"]),
  approvedFacts: z.array(z.string()).default([]),
  forbiddenClaims: z.array(z.string()).default([]),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#6D4AFF"),
});
export type CreateBrandInput = z.infer<typeof CreateBrandSchema>;

export const JobTypeSchema = z.enum([
  "publish_post",
  "refresh_social_token",
  "process_media",
  "render_video",
  "execute_automation",
  "send_notification",
  "generate_report",
]);
export type JobType = z.infer<typeof JobTypeSchema>;

export const JobRecordSchema = z.object({
  id: z.string().min(1),
  organizationId: z.string().min(1),
  type: JobTypeSchema,
  idempotencyKey: z.string().min(1),
  payload: z.record(z.unknown()),
  status: z.enum(["pending", "running", "completed", "failed", "dead_letter"]),
  attempts: z.number().int().nonnegative(),
  maxAttempts: z.number().int().positive().default(3),
  runAt: z.string().datetime(),
  lastError: z.string().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type JobRecord = z.infer<typeof JobRecordSchema>;
