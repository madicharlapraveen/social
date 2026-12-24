import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";
import { generateGroundedCustomerReply } from "@/lib/ai-reply-agent";

export async function POST(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const customerMessage = String(body.customerMessage ?? "").trim();
  if (!customerMessage) {
    return NextResponse.json({ error: "customerMessage is required." }, { status: 400 });
  }

  const channelRaw = String(body.channel ?? "WhatsApp");
  const channel =
    channelRaw === "Instagram" || channelRaw === "Facebook" ? channelRaw : "WhatsApp";

  const orgRef = ctx.db.collection("organizations").doc(ctx.orgId);
  const [orgSnap, rulesSnap] = await Promise.all([
    orgRef.get(),
    orgRef.collection("automationRules").limit(10).get(),
  ]);

  const businessName = String(orgSnap.data()?.name ?? "Social by Aispace");
  const ruleSummary = rulesSnap.docs.map((d) => String(d.data().name ?? "")).filter(Boolean);

  const result = await generateGroundedCustomerReply({
    businessName,
    channel,
    customerMessage,
    ruleSummary,
  });

  return NextResponse.json(result);
}
