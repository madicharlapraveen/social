import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";

export type OrderStatus = "new" | "confirmed" | "paid" | "delivered" | "cancelled";

export interface OrgOrderRecord {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  channel: "WhatsApp" | "Instagram" | "Facebook" | "Manual";
  itemsSummary: string;
  amountInr: number;
  status: OrderStatus;
  paymentGateway: "razorpay" | "cashfree" | "phonepe" | "cod" | "pending";
  createdAt: string;
  updatedAt: string;
}

const VALID_CHANNELS = new Set(["WhatsApp", "Instagram", "Facebook", "Manual"]);
const VALID_GATEWAYS = new Set(["razorpay", "cashfree", "phonepe", "cod", "pending"]);

export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const snap = await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("orders")
    .orderBy("createdAt", "desc")
    .limit(100)
    .get();

  const orders = snap.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as OrgOrderRecord[];

  return NextResponse.json({ organizationId: ctx.orgId, orders });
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
  const itemsSummary = String(body.itemsSummary ?? "").trim();
  const amountInr = Number(body.amountInr ?? 0);

  if (!customerName || !itemsSummary) {
    return NextResponse.json(
      { error: "customerName and itemsSummary are required." },
      { status: 400 }
    );
  }
  if (!Number.isFinite(amountInr) || amountInr < 0) {
    return NextResponse.json({ error: "amountInr must be a non-negative number." }, { status: 400 });
  }

  const rawChannel = String(body.channel ?? "Manual");
  const channel = (VALID_CHANNELS.has(rawChannel) ? rawChannel : "Manual") as OrgOrderRecord["channel"];
  const rawGateway = String(body.paymentGateway ?? "pending");
  const paymentGateway = (
    VALID_GATEWAYS.has(rawGateway) ? rawGateway : "pending"
  ) as OrgOrderRecord["paymentGateway"];

  const now = new Date().toISOString();
  const orderRef = ctx.db.collection("organizations").doc(ctx.orgId).collection("orders").doc();
  const orderNumber = `ORD-${Date.now().toString().slice(-6)}`;

  const record: OrgOrderRecord = {
    id: orderRef.id,
    orderNumber,
    customerName,
    customerPhone: String(body.customerPhone ?? "").trim(),
    channel,
    itemsSummary,
    amountInr: Math.round(amountInr),
    status: "new",
    paymentGateway,
    createdAt: now,
    updatedAt: now,
  };

  await orderRef.set(record);
  return NextResponse.json({ order: record }, { status: 201 });
}
