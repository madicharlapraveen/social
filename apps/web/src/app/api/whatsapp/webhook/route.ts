import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  normalizeWhatsAppWebhookEvents,
  type WhatsAppWebhookEntry,
} from "@/lib/meta-coexistence";
import { processInboundEvent } from "@/lib/inbound-processor";
import { getAdminFirestore } from "@/lib/firebase-admin";

/**
 * Official WhatsApp Business Cloud API webhook endpoint.
 * - GET handles Meta's hub.challenge verification.
 * - POST validates HMAC-SHA256 X-Hub-Signature-256 and normalizes incoming message events.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  const expected =
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim() ||
    process.env.META_WEBHOOK_VERIFY_TOKEN?.trim() ||
    "";

  if (!expected || mode !== "subscribe" || !token || !challenge) {
    return NextResponse.json(
      { error: "Webhook verification failed. Check WHATSAPP_WEBHOOK_VERIFY_TOKEN." },
      { status: 403 }
    );
  }

  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Invalid verify token." }, { status: 403 });
  }

  return new NextResponse(challenge, {
    status: 200,
    headers: { "content-type": "text/plain" },
  });
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  const secret =
    process.env.WHATSAPP_APP_SECRET?.trim() ||
    process.env.META_WEBHOOK_APP_SECRET?.trim() ||
    process.env.META_APP_SECRET?.trim() ||
    "";

  if (!secret || !signature || !signature.startsWith("sha256=")) {
    return NextResponse.json(
      { error: "Invalid or missing X-Hub-Signature-256 header." },
      { status: 401 }
    );
  }

  const expectedSig = `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;
  const a = Buffer.from(expectedSig, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Webhook signature mismatch." }, { status: 401 });
  }

  let parsed: { entry?: WhatsAppWebhookEntry[] };
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const normalized = normalizeWhatsAppWebhookEvents(parsed.entry ?? []);
  const defaultOrgId = process.env.DEFAULT_WEBHOOK_ORG_ID?.trim() || "org_default";

  const db = getAdminFirestore();

  // Pause AI on coexistence phone-app echoes (`smb_message_echoes`)
  if (db && normalized.echoes.length > 0) {
    const pauseUntil = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    for (const echo of normalized.echoes) {
      const idxDoc = echo.phoneNumberId
        ? await db.collection("whatsappPhoneIndex").doc(echo.phoneNumberId).get().catch(() => null)
        : null;
      const echoOrgId = String(idxDoc?.data()?.orgId ?? defaultOrgId);
      if (echo.to) {
        const threadId = `whatsapp_${echo.to.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        await db
          .collection("organizations")
          .doc(echoOrgId)
          .collection("inboxThreads")
          .doc(threadId)
          .set({ humanPausedUntil: pauseUntil, updatedAt: new Date().toISOString() }, { merge: true })
          .catch(() => null);
      }
    }
  }

  // Dispatch inbound text messages into Firestore + Gemini AI processor
  let processedInbound = 0;
  for (const entry of parsed.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const phoneId = change.value?.metadata?.phone_number_id ?? "unknown_phone";
      const idxDoc =
        db && phoneId !== "unknown_phone"
          ? await db.collection("whatsappPhoneIndex").doc(phoneId).get().catch(() => null)
          : null;
      const targetOrgId = String(idxDoc?.data()?.orgId ?? defaultOrgId);

      for (const msg of change.value?.messages ?? []) {
        const text = msg.text?.body?.trim();
        if (!msg.id || !text) continue;
        try {
          await processInboundEvent({
            organizationId: targetOrgId,
            channel: "whatsapp",
            eventType: "message",
            dedupeKey: `whatsapp:message:${phoneId}:${msg.id}`,
            contactId: msg.from ?? "unknown",
            contactName: msg.from ?? "WhatsApp Customer",
            text,
            sourceLabel: `WhatsApp ${phoneId}`,
          });
          processedInbound += 1;

          // Forward to Google Sheets Web App & Inbound Webhook Forwarding when configured
          if (db) {
            const hubSnap = await db
              .collection("organizations")
              .doc(targetOrgId)
              .collection("integrations")
              .doc("hub")
              .get();
            const hub = hubSnap.exists ? hubSnap.data() : null;
            const forwardPayload = JSON.stringify({
              phone: msg.from ?? "",
              name: msg.from ?? "WhatsApp Customer",
              message: text,
              messageId: msg.id,
              phoneNumberId: phoneId,
              timestamp: new Date().toISOString(),
            });
            const sheetUrl = hub?.googleSheets?.inboundEnabled
              ? String(hub.googleSheets.webAppUrl ?? "").trim()
              : "";
            if (sheetUrl.startsWith("https://")) {
              void fetch(sheetUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: forwardPayload,
              }).catch(() => null);
            }
            const webhookUrl = hub?.apiAccess?.inboundForwardingEnabled
              ? String(hub.apiAccess.inboundWebhookUrl ?? "").trim()
              : "";
            if (webhookUrl.startsWith("https://")) {
              void fetch(webhookUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: forwardPayload,
              }).catch(() => null);
            }
          }
        } catch {
          // Keep webhook returning 200 so Meta does not flood retries on transient DB gaps
        }
      }
    }
  }

  // Never log raw message text or phone numbers
  console.log(
    JSON.stringify({
      level: "info",
      event: "whatsapp.webhook.received",
      count: normalized.dedupeKeys.length,
      inboundMessages: normalized.inboundMessages,
      processedInbound,
      coexistenceEchoes: normalized.echoes.length,
      fieldsSeen: normalized.fieldsSeen,
      dedupeKeys: normalized.dedupeKeys,
      ts: new Date().toISOString(),
    })
  );

  return NextResponse.json({
    received: true,
    count: normalized.dedupeKeys.length,
    inboundMessages: normalized.inboundMessages,
    processedInbound,
    coexistenceEchoes: normalized.echoes.length,
    fieldsSeen: normalized.fieldsSeen,
    dedupeKeys: normalized.dedupeKeys,
  });
}
