import { NextResponse } from "next/server";
import { MetaGraphAdapter } from "@social/providers";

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

  // Never log raw message text or secrets — only event type + dedupe key
  console.log(
    JSON.stringify({
      level: "info",
      event: "meta.webhook.received",
      count: events.length,
      dedupeKeys: events.map((e) => e.dedupeKey),
      ts: new Date().toISOString(),
    })
  );

  return NextResponse.json({
    received: true,
    count: events.length,
    dedupeKeys: events.map((e) => e.dedupeKey),
  });
}
