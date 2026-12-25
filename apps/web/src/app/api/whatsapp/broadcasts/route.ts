import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";
import { sendWhatsAppTemplate } from "@/lib/meta-sender";
import { deductOrgCredits, refundOrgCredits } from "@/lib/credits-ledger";

export interface WhatsAppBroadcastRecord {
  id: string;
  name: string;
  templateName: string;
  languageCode: string;
  audienceLabel?: string;
  scheduledAt?: string | null;
  recipientsCount: number;
  sentCount: number;
  failedCount: number;
  status: "queued" | "scheduled" | "sent" | "permission_required";
  createdAt: string;
}

function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, "").trim();
  if (!digits) return null;
  const clean = digits.startsWith("+") ? digits.slice(1) : digits;
  if (clean.length < 8 || clean.length > 15) return null;
  return clean;
}

export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const snap = await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("waBroadcasts")
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();

  const broadcasts = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as WhatsAppBroadcastRecord[];
  return NextResponse.json({ organizationId: ctx.orgId, broadcasts });
}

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

  const name = String(body.name ?? "").trim();
  const templateName = String(body.templateName ?? "").trim();
  const languageCode = String(body.languageCode ?? "en_US").trim() || "en_US";
  const rawList = String(body.recipientsCsv ?? "");
  const audienceSource = String(body.audienceSource ?? "csv");
  const audienceFilter = String(body.audienceFilter ?? "").trim();
  const scheduledAt = body.scheduledAt ? String(body.scheduledAt).trim() : null;

  if (!name || !templateName) {
    return NextResponse.json(
      { error: "Broadcast name and approved WhatsApp templateName are required." },
      { status: 400 }
    );
  }

  // Parse and deduplicate phone numbers (adapted from MIT wacrm broadcast-csv pattern)
  const uniquePhones = new Map<string, string | undefined>();
  for (const line of rawList.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.toLowerCase().startsWith("phone")) continue;
    const [phoneCol, nameCol] = trimmed.split(",").map((s) => s.trim());
    const phone = normalizePhone(phoneCol ?? "");
    if (phone && !uniquePhones.has(phone)) {
      uniquePhones.set(phone, nameCol || undefined);
    }
  }

  // Optionally pull from CRM Leads when targeting All Leads or a Tag/Group
  if (audienceSource === "leads") {
    const leadsSnap = await ctx.db
      .collection("organizations")
      .doc(ctx.orgId)
      .collection("leads")
      .limit(100)
      .get();
    for (const doc of leadsSnap.docs) {
      const d = doc.data();
      if (d.marketingOptIn === false) continue;
      if (audienceFilter) {
        const tags = Array.isArray(d.tags) ? d.tags.map((t) => String(t).toLowerCase()) : [];
        const groups = Array.isArray(d.groups) ? d.groups.map((g) => String(g).toLowerCase()) : [];
        const stage = String(d.stage ?? "").toLowerCase();
        const needle = audienceFilter.toLowerCase();
        if (!tags.includes(needle) && !groups.includes(needle) && stage !== needle) continue;
      }
      const phone = normalizePhone(String(d.phone ?? d.customerPhone ?? ""));
      if (phone && !uniquePhones.has(phone)) {
        uniquePhones.set(phone, String(d.name ?? d.customerName ?? "") || undefined);
      }
    }
  }

  if (uniquePhones.size === 0) {
    return NextResponse.json(
      { error: "Add at least one valid phone number with country code (e.g. +919848012345) or select matching leads." },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const isFutureSchedule = scheduledAt && new Date(scheduledAt).getTime() > Date.now();
  if (isFutureSchedule) {
    const ref = ctx.db.collection("organizations").doc(ctx.orgId).collection("waBroadcasts").doc();
    const scheduledRecord: WhatsAppBroadcastRecord = {
      id: ref.id,
      name,
      templateName,
      languageCode,
      audienceLabel: audienceFilter || (audienceSource === "leads" ? "CRM Leads" : "Custom CSV"),
      scheduledAt,
      recipientsCount: uniquePhones.size,
      sentCount: 0,
      failedCount: 0,
      status: "scheduled",
      createdAt: now,
    };
    await ref.set(scheduledRecord);
    return NextResponse.json({ broadcast: scheduledRecord }, { status: 201 });
  }

  let sentCount = 0;
  let failedCount = 0;
  let permissionRequired = false;

  for (const [phone, contactName] of Array.from(uniquePhones.entries()).slice(0, 50)) {
    const charge = await deductOrgCredits({
      orgId: ctx.orgId,
      action: "whatsapp_marketing_broadcast",
      description: `Broadcast: ${name}`,
    });
    if (!charge.ok) {
      failedCount += 1;
      continue;
    }

    const result = await sendWhatsAppTemplate({
      orgId: ctx.orgId,
      to: phone,
      templateName,
      languageCode,
      bodyParameters: contactName ? [contactName] : undefined,
    });
    if (result.status === "sent") {
      sentCount += 1;
    } else if (result.status === "permission_required") {
      await refundOrgCredits({
        orgId: ctx.orgId,
        amount: charge.deducted,
        reason: "WhatsApp API token not connected",
      });
      permissionRequired = true;
      break;
    } else {
      await refundOrgCredits({
        orgId: ctx.orgId,
        amount: charge.deducted,
        reason: result.error || "WhatsApp template send failed",
      });
      failedCount += 1;
    }
  }

  const ref = ctx.db.collection("organizations").doc(ctx.orgId).collection("waBroadcasts").doc();
  const record: WhatsAppBroadcastRecord = {
    id: ref.id,
    name,
    templateName,
    languageCode,
    audienceLabel: audienceFilter || (audienceSource === "leads" ? "CRM Leads" : "Custom CSV"),
    scheduledAt: null,
    recipientsCount: uniquePhones.size,
    sentCount,
    failedCount,
    status: permissionRequired ? "permission_required" : "sent",
    createdAt: now,
  };

  await ref.set(record);
  return NextResponse.json({ broadcast: record }, { status: 201 });
}

export async function DELETE(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) return NextResponse.json({ error: "Missing id." }, { status: 400 });

  await ctx.db.collection("organizations").doc(ctx.orgId).collection("waBroadcasts").doc(id).delete();
  return NextResponse.json({ deleted: true, id });
}
