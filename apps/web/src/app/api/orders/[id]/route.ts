import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";
import type { OrderStatus } from "@/app/api/orders/route";

const VALID_STATUSES = new Set<OrderStatus>([
  "new",
  "confirmed",
  "paid",
  "delivered",
  "cancelled",
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing order id." }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const nextStatus = String(body.status ?? "") as OrderStatus;
  if (!VALID_STATUSES.has(nextStatus)) {
    return NextResponse.json({ error: "Invalid order status." }, { status: 400 });
  }

  const ref = ctx.db.collection("organizations").doc(ctx.orgId).collection("orders").doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const updatedAt = new Date().toISOString();
  await ref.update({ status: nextStatus, updatedAt });
  return NextResponse.json({ id, status: nextStatus, updatedAt });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const { id } = await context.params;
  const ref = ctx.db.collection("organizations").doc(ctx.orgId).collection("orders").doc(id);
  await ref.delete();
  return NextResponse.json({ deleted: true, id });
}
