import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  const signature = request.headers.get("x-razorpay-signature");
  const rawBody = await request.text();

  if (!secret) {
    return NextResponse.json(
      {
        error: "RAZORPAY_WEBHOOK_SECRET is not configured yet.",
        status: "unconfigured",
      },
      { status: 503 }
    );
  }

  if (!signature) {
    return NextResponse.json({ error: "Missing x-razorpay-signature header." }, { status: 401 });
  }

  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Invalid Razorpay webhook signature." }, { status: 401 });
  }

  let eventName = "unknown";
  try {
    const parsed = JSON.parse(rawBody) as { event?: string };
    eventName = parsed.event ?? "unknown";
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  console.log(
    JSON.stringify({
      level: "info",
      event: "razorpay.webhook.verified",
      razorpayEvent: eventName,
      ts: new Date().toISOString(),
    })
  );

  return NextResponse.json({ verified: true, event: eventName });
}
