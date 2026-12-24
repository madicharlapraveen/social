import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { MetaGraphAdapter } from "./index.js";

test("Meta adapter never fakes publishing without credentials", async () => {
  const adapter = new MetaGraphAdapter("v27.0");
  const result = await adapter.publishPost("", {
    providerAccountId: "ig_123",
    caption: "Test",
    mediaUrls: [],
    mediaType: "image",
  });
  assert.equal(result.outcome, "permission_required");
});

test("Meta adapter marks personal Instagram accounts unsupported", async () => {
  const adapter = new MetaGraphAdapter("v27.0");
  const caps = await adapter.discoverCapabilities("token", "personal");
  assert.equal(caps.canPublishImage.status, "unsupported");
  assert.equal(caps.canSendMessages.status, "unsupported");
});

test("Meta webhook HMAC-SHA256 verification validates signatures strictly", () => {
  const adapter = new MetaGraphAdapter("v27.0");
  const secret = "test_webhook_secret";
  const body = JSON.stringify({ object: "instagram" });
  const sig = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
  assert.equal(adapter.verifyWebhookSignature(body, sig, secret), true);
  assert.equal(adapter.verifyWebhookSignature(body, "sha256=bad", secret), false);
  assert.equal(adapter.verifyWebhookSignature(body, null, secret), false);
});

test("Meta OAuth URL builder pins mode scopes and state", () => {
  const adapter = new MetaGraphAdapter("v27.0");
  const igUrl = new URL(
    adapter.buildOAuthUrl({
      mode: "instagram_login",
      appId: "12345",
      redirectUri: "https://social.aispace.co.in/api/meta/oauth/callback",
      state: "csrf_state_abc",
    })
  );
  assert.equal(igUrl.searchParams.get("state"), "csrf_state_abc");
  assert.match(igUrl.searchParams.get("scope") ?? "", /instagram_business_content_publish/);

  const fbUrl = new URL(
    adapter.buildOAuthUrl({
      mode: "facebook_login",
      appId: "12345",
      redirectUri: "https://social.aispace.co.in/api/meta/oauth/callback",
      state: "csrf_state_xyz",
    })
  );
  assert.match(fbUrl.pathname, /\/v27\.0\/dialog\/oauth/);
});

test("Meta webhook challenge & event normalization generate stable dedupe keys", () => {
  const adapter = new MetaGraphAdapter("v27.0");
  assert.equal(
    adapter.verifyWebhookChallenge({
      mode: "subscribe",
      verifyToken: "verify_me",
      challenge: "998877",
      expectedToken: "verify_me",
    }),
    "998877"
  );
  assert.equal(
    adapter.verifyWebhookChallenge({
      mode: "subscribe",
      verifyToken: "wrong",
      challenge: "998877",
      expectedToken: "verify_me",
    }),
    null
  );

  const events = adapter.normalizeWebhookPayload({
    object: "instagram",
    entry: [
      {
        id: "ig_account_1",
        time: 1766380000000,
        changes: [{ field: "comments", value: { id: "cmt_42", text: "CHECKUP slots?" } }],
      },
    ],
  });
  assert.equal(events.length, 1);
  assert.equal(events[0]?.eventType, "comment");
  assert.equal(events[0]?.dedupeKey, "instagram:comment:ig_account_1:cmt_42");
});
