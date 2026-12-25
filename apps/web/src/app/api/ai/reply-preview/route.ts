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
  const [orgSnap, rulesSnap, catalogSnap, docsSnap, memSnap, bookingsSnap] = await Promise.all([
    orgRef.get(),
    orgRef.collection("automationRules").limit(10).get(),
    orgRef.collection("catalog").limit(30).get(),
    orgRef.collection("knowledgeDocs").limit(10).get(),
    orgRef.collection("knowledgeMemory").limit(15).get(),
    orgRef.collection("bookings").where("status", "==", "confirmed").limit(15).get(),
  ]);

  const businessName = String(orgSnap.data()?.name ?? "Social by Aispace");
  const ruleSummary = [
    ...rulesSnap.docs.map((d) => String(d.data().name ?? "")),
    ...bookingsSnap.docs.map((b) => {
      const d = b.data();
      return `Booked slot (unavailable): ${String(d.date ?? "")} ${String(d.timeSlot ?? "")} (${String(d.service ?? "")})`;
    }),
  ].filter(Boolean);
  const catalogSummary = catalogSnap.docs.map((d) => {
    const data = d.data();
    return `${String(data.name ?? "")} — ₹${Number(data.price ?? 0).toLocaleString("en-IN")} (${String(data.stock ?? "in_stock").replace("_", " ")})`;
  });
  const knowledgeTexts = [
    ...docsSnap.docs.map((d) => `${String(d.data().title ?? "")}: ${String(d.data().content ?? "")}`),
    ...memSnap.docs.map((m) => `Memory fact: ${String(m.data().fact ?? "")}`),
  ].filter(Boolean);

  const result = await generateGroundedCustomerReply({
    businessName,
    channel,
    customerMessage,
    knowledgeTexts,
    catalogSummary,
    ruleSummary,
  });

  return NextResponse.json(result);
}
