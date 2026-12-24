import test from "node:test";
import assert from "node:assert/strict";
import {
  hasPermission,
  assertPermission,
  validateMediaFile,
  validateCaptionForPlatform,
  formatBytes,
  buildPublishIdempotencyKey,
  computeBackoffMs,
  InMemoryJobQueue,
  evaluateAutomationRule,
  checkPlanLimit,
  type AutomationRule,
} from "./index.js";
import { encryptSecret, decryptSecret } from "./crypto.js";

test("RBAC enforces tenant roles accurately", () => {
  assert.equal(hasPermission("owner", "org:billing"), true);
  assert.equal(hasPermission("admin", "org:billing"), false);
  assert.equal(hasPermission("client_approver", "posts:approve"), true);
  assert.equal(hasPermission("client_approver", "posts:create"), false);
  assert.equal(hasPermission("viewer", "posts:publish"), false);
  assert.throws(() => assertPermission("viewer", "posts:create"));
});

test("AES-256-GCM token encryption round-trips safely", () => {
  const key = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  const secret = "IGQVJX_mock_token_never_log";
  const encrypted = encryptSecret(secret, key);
  assert.notEqual(encrypted, secret);
  assert.equal(decryptSecret(encrypted, key), secret);
});

test("Media validation enforces allowed MIME types and file size caps", () => {
  assert.deepEqual(
    validateMediaFile({ name: "reel.mp4", mimeType: "video/mp4", sizeBytes: 10 * 1024 * 1024 }),
    { ok: true, kind: "video" }
  );
  const badMime = validateMediaFile({ name: "script.exe", mimeType: "application/x-msdownload", sizeBytes: 1024 });
  assert.equal(badMime.ok, false);
  const tooBig = validateMediaFile({ name: "huge.png", mimeType: "image/png", sizeBytes: 40 * 1024 * 1024 });
  assert.equal(tooBig.ok, false);
  assert.equal(formatBytes(2048), "2.0 KB");
});

test("Platform caption limits flag overflow accurately", () => {
  const ok = validateCaptionForPlatform("Instagram", "Hello world");
  assert.equal(ok.valid, true);
  assert.equal(ok.remaining, 2189);
  const over = validateCaptionForPlatform("Instagram", "a".repeat(2205));
  assert.equal(over.valid, false);
  assert.equal(over.remaining, -5);
  const xOver = validateCaptionForPlatform("X", "x".repeat(281));
  assert.equal(xOver.valid, false);
  assert.equal(xOver.limit, 280);
});

test("JobQueue deduplicates idempotency keys and retries transient errors to dead_letter", () => {
  const queue = new InMemoryJobQueue();
  const key = buildPublishIdempotencyKey({
    organizationId: "org_1",
    postId: "post_1",
    platform: "Instagram",
    scheduledIso: "2026-12-22T09:00:00.000Z",
  });

  const first = queue.enqueue(
    {
      organizationId: "org_1",
      type: "publish_post",
      idempotencyKey: key,
      payload: { postId: "post_1" },
      runAt: "2026-12-22T09:00:00.000Z",
      maxAttempts: 2,
    },
    "2026-12-22T08:00:00.000Z"
  );
  const dup = queue.enqueue(
    {
      organizationId: "org_1",
      type: "publish_post",
      idempotencyKey: key,
      payload: { postId: "post_1" },
      runAt: "2026-12-22T09:00:00.000Z",
    },
    "2026-12-22T08:05:00.000Z"
  );
  assert.equal(first.deduplicated, false);
  assert.equal(dup.deduplicated, true);
  assert.equal(dup.job.id, first.job.id);

  // Claim and fail transiently -> schedules retry with backoff
  const claimed1 = queue.claimDue("2026-12-22T09:01:00.000Z");
  assert.equal(claimed1.length, 1);
  const retried = queue.fail(first.job.id, "HTTP 429 rate limit", "2026-12-22T09:01:00.000Z");
  assert.equal(retried?.status, "pending");
  assert.equal(computeBackoffMs(1), 5000);
  assert.equal(computeBackoffMs(2), 10000);

  // Claim second time and fail transiently -> exhausted -> dead_letter
  const claimed2 = queue.claimDue("2026-12-22T09:05:00.000Z");
  assert.equal(claimed2.length, 1);
  const dead = queue.fail(first.job.id, "timeout reaching provider", "2026-12-22T09:05:00.000Z");
  assert.equal(dead?.status, "dead_letter");
  assert.equal(queue.stats().deadLetter, 1);
});

test("JobQueue marks permanent errors failed without retry", () => {
  const queue = new InMemoryJobQueue();
  const { job } = queue.enqueue({
    organizationId: "org_1",
    type: "publish_post",
    idempotencyKey: "pub:org_1:post_2:instagram:2026-12-22T10:00:00.000Z",
    payload: { postId: "post_2" },
    runAt: "2026-12-22T10:00:00.000Z",
  });
  queue.claimDue("2026-12-22T10:00:00.000Z");
  const failed = queue.fail(job.id, "Invalid OAuth token revoked");
  assert.equal(failed?.status, "failed");
  assert.equal(queue.stats().failed, 1);
});

test("Automation engine escalates sensitive keywords and respects cooldown/opt-out", () => {
  const rule: AutomationRule = {
    id: "rule-1",
    name: "Checkup enquiry",
    active: true,
    platform: "Instagram",
    mode: "approval_required",
    matchType: "contains",
    keywords: ["checkup", "slots"],
    excludeTerms: ["spam"],
    publicReplyTemplate: "Thanks for asking — we sent details.",
    privateReplyTemplate: "Share your preferred day to check clinic timings.",
    cooldownMinutes: 60,
    dailyCap: 50,
    createLead: true,
  };

  const matched = evaluateAutomationRule({
    rule,
    commentText: "Any CHECKUP slots this Saturday?",
    canSendPrivateReply: true,
  });
  assert.equal(matched.action, "draft_reply");
  assert.equal(matched.shouldCreateLead, true);

  const escalated = evaluateAutomationRule({
    rule,
    commentText: "I want a refund complaint about my checkup",
  });
  assert.equal(escalated.action, "escalate_human");
  assert.equal(escalated.shouldCreateLead, false);

  const cooled = evaluateAutomationRule({
    rule,
    commentText: "checkup",
    withinCooldown: true,
  });
  assert.equal(cooled.action, "skip");

  const optedOut = evaluateAutomationRule({
    rule,
    commentText: "checkup",
    isSuppressed: true,
  });
  assert.equal(optedOut.action, "skip");
});

test("Server plan entitlement checker blocks over-quota usage", () => {
  const ok = checkPlanLimit({ planId: "starter", metric: "brands", currentUsage: 0 });
  assert.equal(ok.allowed, true);
  assert.equal(ok.limit, 1);

  const blocked = checkPlanLimit({ planId: "starter", metric: "brands", currentUsage: 1 });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);

  const agency = checkPlanLimit({ planId: "agency", metric: "aiCredits", currentUsage: 200, requestedDelta: 50 });
  assert.equal(agency.allowed, true);
  assert.equal(agency.limit, 2500);
});
