import { NextResponse } from "next/server";
import { MetaGraphAdapter } from "@social/providers";
import { processInboundEvent } from "@/lib/inbound-processor";
import { getAdminFirestore } from "@/lib/firebase-admin";
import {
  pickReplyVariant,
  replyInstagramComment,
  sendInstagramPrivateReply,
} from "@/lib/meta-sender";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const adapter = new MetaGraphAdapter();
  const expectedToken = process.env.META_WEBHOOK_VERIFY_TOKEN || "";

  const challenge = adapter.verifyWebhookChallenge({
    mode: searchParams.get("hub.mode"),
    verifyToken: searchParams.get("hub.verify_token"),
    challenge: searchParams.get("hub.challenge"),
    expectedToken,
  });

  if (!challenge) {
    return NextResponse.json(
      { error: "Webhook verification failed. Check META_WEBHOOK_VERIFY_TOKEN." },
      { status: 403 }
    );
  }

  return new NextResponse(challenge, {
    status: 200,
    headers: { "content-type": "text/plain" },
  });
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  const secret = process.env.META_WEBHOOK_APP_SECRET || process.env.META_APP_SECRET || "";

  const adapter = new MetaGraphAdapter();
  if (!secret || !adapter.verifyWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json(
      { error: "Invalid or missing X-Hub-Signature-256 header." },
      { status: 401 }
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const events = adapter.normalizeWebhookPayload(parsed);
  const defaultOrgId = process.env.DEFAULT_WEBHOOK_ORG_ID?.trim() || "org_default";
  const db = getAdminFirestore();

  let processedCount = 0;
  let autoDmAttempted = 0;

  for (const ev of events) {
    if (ev.eventType !== "comment" && ev.eventType !== "message") continue;
    const text = ev.textPreview?.trim() || "";
    if (!text) continue;

    try {
      const res = await processInboundEvent({
        organizationId: defaultOrgId,
        channel: "instagram",
        eventType: ev.eventType,
        dedupeKey: ev.dedupeKey,
        contactId: ev.accountId,
        contactName: ev.accountId,
        text,
        sourceLabel: `${ev.provider} ${ev.eventType}`,
        occurredAt: ev.occurredAt,
      });
      if (!res.deduplicated) processedCount += 1;

      // Match active Instagram Comment-to-DM campaigns when a comment arrives
      if (ev.eventType === "comment" && !res.deduplicated && db) {
        const campsSnap = await db
          .collection("organizations")
          .doc(defaultOrgId)
          .collection("igCampaigns")
          .where("active", "==", true)
          .limit(20)
          .get();

        const lower = text.toLowerCase();
        const matchedDoc = campsSnap.docs.find((doc) => {
          const c = doc.data();
          if (c.matchMode === "any_comment") return true;
          const kws = Array.isArray(c.keywords) ? (c.keywords as string[]) : [];
          if (c.matchMode === "exact") {
            return kws.some((k) => lower === k.toLowerCase());
          }
          return kws.some((k) => lower.includes(k.toLowerCase()));
        });

        if (matchedDoc) {
          const matched = matchedDoc.data();
          let publicReplyStatus = "draft";
          let dmStatus = matched.requireFollowGate ? "follow_gate_pending" : "draft";

          if (matched.safetyMode === "controlled_auto") {
            const igToken = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
            const publicReply = pickReplyVariant(
              Array.isArray(matched.publicReplyVariants)
                ? (matched.publicReplyVariants as string[])
                : [],
              "Sent details to your DM!"
            );
            if (igToken) {
              autoDmAttempted += 1;
              const [pubRes, dmRes] = await Promise.allSettled([
                replyInstagramComment({
                  commentId: ev.externalEventId,
                  accessToken: igToken,
                  text: publicReply,
                }),
                sendInstagramPrivateReply({
                  igUserId: ev.accountId,
                  commentId: ev.externalEventId,
                  accessToken: igToken,
                  text: String(matched.dmText ?? ""),
                }),
              ]);
              publicReplyStatus =
                pubRes.status === "fulfilled" ? pubRes.value.status : "provider_error";
              dmStatus = dmRes.status === "fulfilled" ? dmRes.value.status : "provider_error";
            } else {
              publicReplyStatus = "permission_required";
              dmStatus = "permission_required";
            }
          }

          await db
            .collection("organizations")
            .doc(defaultOrgId)
            .collection("igDeliveries")
            .add({
              campaignId: matchedDoc.id,
              campaignName: String(matched.name ?? "Instagram Auto-DM"),
              commentId: ev.externalEventId,
              actorId: ev.accountId,
              commentText: text.slice(0, 240),
              matchedKeyword:
                matched.matchMode === "any_comment" ? "*" : String((matched.keywords ?? [])[0] ?? ""),
              publicReplyStatus,
              dmStatus,
              createdAt: new Date().toISOString(),
            });
        }
      }
    } catch {
      // Never fail webhook 200 on transient DB errors
    }
  }

  // Never log raw message text or secrets — only event type + dedupe key
  console.log(
    JSON.stringify({
      level: "info",
      event: "meta.webhook.received",
      count: events.length,
      processedCount,
      autoDmAttempted,
      dedupeKeys: events.map((e) => e.dedupeKey),
      ts: new Date().toISOString(),
    })
  );

  return NextResponse.json({
    received: true,
    count: events.length,
    processedCount,
    autoDmAttempted,
    dedupeKeys: events.map((e) => e.dedupeKey),
  });
}
