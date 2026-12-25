import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase-admin";
import { sendWhatsAppText } from "@/lib/meta-sender";

export async function POST(
  request: Request,
  context: { params: Promise<{ orgId: string }> }
) {
  const { orgId } = await context.params;
  const db = getAdminFirestore();
  if (!db || !orgId) {
    return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const orderNumber = String(payload.number ?? payload.id ?? Date.now());
  const billing = (payload.billing ?? {}) as Record<string, unknown>;
  const customerName =
    `${String(billing.first_name ?? "")} ${String(billing.last_name ?? "")}`.trim() ||
    "WooCommerce Customer";
  const phone = String(billing.phone ?? "").replace(/[^\d+]/g, "");
  const totalAmount = Number(payload.total ?? 0) || 0;
  const rawStatus = String(payload.status ?? "pending").toLowerCase();

  const status =
    rawStatus === "completed"
      ? "delivered"
      : rawStatus === "processing"
        ? "paid"
        : rawStatus === "cancelled"
          ? "cancelled"
          : "pending";

  const orderRef = db
    .collection("organizations")
    .doc(orgId)
    .collection("orders")
    .doc(`woo_${orderNumber}`);

  await orderRef.set(
    {
      id: orderRef.id,
      source: "woocommerce",
      orderNumber,
      customerName,
      customerPhone: phone,
      totalAmount,
      currency: String(payload.currency ?? "INR"),
      status,
      paymentGateway: "woocommerce",
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );

  if (phone) {
    await sendWhatsAppText({
      orgId,
      to: phone,
      text: `Hi ${customerName}, your order #${orderNumber} (${String(payload.currency ?? "INR")} ${totalAmount}) status is now ${status}.`,
    }).catch(() => null);
  }

  return NextResponse.json({ received: true, orderId: orderRef.id, status });
}
