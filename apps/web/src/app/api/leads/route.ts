import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";

export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const orgRef = ctx.db.collection("organizations").doc(ctx.orgId);
  const [leadsSnap, metaDoc] = await Promise.all([
    orgRef.collection("leads").orderBy("createdAt", "desc").limit(100).get().catch(() => null),
    orgRef.collection("settings").doc("crmMeta").get(),
  ]);

  const leads = (leadsSnap?.docs ?? []).map((d) => ({ id: d.id, ...d.data() }));
  const meta = metaDoc.exists ? metaDoc.data() : {};

  return NextResponse.json({
    organizationId: ctx.orgId,
    leads,
    groups: Array.isArray(meta?.groups) ? meta.groups : null,
    customFields: Array.isArray(meta?.customFields) ? meta.customFields : null,
  });
}

export async function POST(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const orgRef = ctx.db.collection("organizations").doc(ctx.orgId);

  if (body.kind === "group") {
    const name = String(body.name ?? "").trim();
    if (!name) return NextResponse.json({ error: "Group name is required." }, { status: 400 });
    const metaRef = orgRef.collection("settings").doc("crmMeta");
    const snap = await metaRef.get();
    const existing = Array.isArray(snap.data()?.groups) ? snap.data()?.groups : [];
    const nextGroup = { id: `grp-${Date.now()}`, name, count: 0 };
    await metaRef.set({ groups: [...existing, nextGroup] }, { merge: true });
    return NextResponse.json({ group: nextGroup }, { status: 201 });
  }

  if (body.kind === "field") {
    const label = String(body.label ?? "").trim();
    if (!label) return NextResponse.json({ error: "Field label is required." }, { status: 400 });
    const metaRef = orgRef.collection("settings").doc("crmMeta");
    const snap = await metaRef.get();
    const existing = Array.isArray(snap.data()?.customFields) ? snap.data()?.customFields : [];
    const nextField = { key: `field_${existing.length + 1}`, label, type: "text" };
    await metaRef.set({ customFields: [...existing, nextField] }, { merge: true });
    return NextResponse.json({ field: nextField }, { status: 201 });
  }

  const name = String(body.name ?? "").trim();
  const enquiry = String(body.enquiry ?? "").trim();
  if (!name || !enquiry) {
    return NextResponse.json({ error: "Name and enquiry are required." }, { status: 400 });
  }

  const ref = orgRef.collection("leads").doc();
  const lead = {
    id: ref.id,
    name,
    source: String(body.source ?? "Direct enquiry").trim(),
    enquiry,
    stage: String(body.stage ?? "New"),
    assignedTo: String(body.assignedTo ?? "Unassigned"),
    phone: String(body.phone ?? "").trim(),
    createdAt: new Date().toISOString(),
  };
  await ref.set(lead);
  return NextResponse.json({ lead }, { status: 201 });
}

export async function PATCH(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = String(body.id ?? "").trim();
  if (!id) return NextResponse.json({ error: "Lead id is required." }, { status: 400 });

  const update: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (typeof body.stage === "string") update.stage = body.stage;
  if (typeof body.assignedTo === "string") update.assignedTo = body.assignedTo;

  await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("leads")
    .doc(id)
    .set(update, { merge: true });

  return NextResponse.json({ updated: true, id });
}

export async function DELETE(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) return NextResponse.json({ error: "Missing id." }, { status: 400 });

  await ctx.db.collection("organizations").doc(ctx.orgId).collection("leads").doc(id).delete();
  return NextResponse.json({ deleted: true, id });
}
