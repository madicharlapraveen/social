import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";

export type BookingStatus = "pending" | "confirmed" | "completed" | "cancelled";

export interface BookingRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  service: string;
  date: string;
  timeSlot: string;
  channel: "WhatsApp" | "Instagram" | "Facebook" | "Manual";
  status: BookingStatus;
  notes: string;
  createdAt: string;
}

const VALID_STATUSES = new Set<BookingStatus>(["pending", "confirmed", "completed", "cancelled"]);

export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const snap = await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("bookings")
    .orderBy("createdAt", "desc")
    .limit(100)
    .get();

  const bookings = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as BookingRecord[];
  return NextResponse.json({ organizationId: ctx.orgId, bookings });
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

  const customerName = String(body.customerName ?? "").trim();
  const service = String(body.service ?? "").trim();
  const date = String(body.date ?? "").trim();
  const timeSlot = String(body.timeSlot ?? "").trim();

  if (!customerName || !service || !date || !timeSlot) {
    return NextResponse.json(
      { error: "Customer name, service, date, and time slot are required." },
      { status: 400 }
    );
  }

  const channelRaw = String(body.channel ?? "WhatsApp");
  const channel: BookingRecord["channel"] =
    channelRaw === "Instagram" || channelRaw === "Facebook" || channelRaw === "Manual"
      ? channelRaw
      : "WhatsApp";

  const ref = ctx.db.collection("organizations").doc(ctx.orgId).collection("bookings").doc();
  const record: BookingRecord = {
    id: ref.id,
    customerName,
    customerPhone: String(body.customerPhone ?? "").trim(),
    service,
    date,
    timeSlot,
    channel,
    status: "confirmed",
    notes: String(body.notes ?? "").trim(),
    createdAt: new Date().toISOString(),
  };

  await ref.set(record);
  return NextResponse.json({ booking: record }, { status: 201 });
}

export async function PATCH(request: Request) {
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

  const id = String(body.id ?? "").trim();
  const status = String(body.status ?? "") as BookingStatus;
  if (!id || !VALID_STATUSES.has(status)) {
    return NextResponse.json({ error: "Valid id and status are required." }, { status: 400 });
  }

  await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("bookings")
    .doc(id)
    .set({ status }, { merge: true });

  return NextResponse.json({ id, status });
}

export async function DELETE(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) return NextResponse.json({ error: "Missing id." }, { status: 400 });

  await ctx.db.collection("organizations").doc(ctx.orgId).collection("bookings").doc(id).delete();
  return NextResponse.json({ deleted: true, id });
}
