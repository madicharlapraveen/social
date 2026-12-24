import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerIdToken } from "@/lib/firebase-admin";
import { processInboundEvent } from "@/lib/inbound-processor";

const SimulateSchema = z.object({
  channel: z.enum(["whatsapp", "instagram"]).default("whatsapp"),
  eventType: z.enum(["message", "comment"]).default("message"),
  contactId: z.string().min(1).max(80).default("demo_contact_1"),
  contactName: z.string().min(1).max(80).default("Ananya Reddy"),
  text: z.string().min(1).max(1000),
  dedupeKey: z.string().optional(),
});

/**
 * Authenticated dry-run endpoint to test the REAL Firestore inbound workflow
 * (dedupe -> STOP opt-out -> guardrail engine -> thread -> audit log -> CRM lead)
 * before Meta App Review credentials are connected.
 */
export async function POST(request: Request) {
  const verified = await verifyBearerIdToken(request);
  if (!verified.ok) {
    return NextResponse.json({ error: verified.error }, { status: verified.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = SimulateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const orgId =
    typeof verified.token.orgId === "string" && verified.token.orgId.trim()
      ? verified.token.orgId.trim()
      : `org_${verified.token.uid.slice(0, 12)}`;
  const d = parsed.data;
  const dedupeKey = d.dedupeKey?.trim() || `sim:${d.channel}:${d.contactId}:${Date.now()}`;

  const result = await processInboundEvent({
    organizationId: orgId,
    channel: d.channel,
    eventType: d.eventType,
    dedupeKey,
    contactId: d.contactId,
    contactName: d.contactName,
    text: d.text,
    sourceLabel: `Simulated ${d.channel} ${d.eventType}`,
  });

  return NextResponse.json({
    simulated: true,
    organizationId: orgId,
    dedupeKey,
    ...result,
  });
}
