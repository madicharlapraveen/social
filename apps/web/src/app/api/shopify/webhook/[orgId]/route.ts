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

  const orderNumber = String(payload.order_number ?? payload.id ?? Date.now());
  const customer = (payload.customer ?? {}) as Record<string, unknown>;
  const customerName =
    `${String(customer.first_name ?? "")} ${String(customer.last_name ?? "")}`.trim() ||
    "Shopify Customer";
  const phone = String(
    payload.phone ?? customer.phone ?? ""
  ).replace(/[^\d+]/g, "");
  const totalAmount = Number(payload.total_price ?? 0) || 0;
  const financialStatus = String(payload.financial_status ?? "pending").toLowerCase();
  const fulfillmentStatus = String(payload.fulfillment_status ?? "").toLowerCase();

  const status =
    fulfillmentStatus === "fulfilled"
      ? "shipped"
      : financialStatus === "paid"
        ? "paid"
        : "pending";

  const orderRef = db
    .collection("organizations")
    .doc(orgId)
    .collection("orders")
    .doc(`shopify_${orderNumber}`);

  await orderRef.set(
    {
      id: orderRef.id,
      source: "shopify",
      orderNumber,
      customerName,
      customerPhone: phone,
      totalAmount,
      currency: String(payload.currency ?? "INR"),
      status,
      paymentGateway: "shopify",
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );

  if (phone) {
    await sendWhatsAppText({
      orgId,
      to: phone,
      text: `Hi ${customerName}, your Shopify order #${orderNumber} (${String(payload.currency ?? "INR")} ${totalAmount}) is now ${status}.`,
    }).catch(() => null);
  }

  return NextResponse.json({ received: true, orderId: orderRef.id, status });
}
