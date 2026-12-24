import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";

/**
 * Real Firestore-backed analytics summary for the verified user's organization.
 * Returns zeroed counts cleanly when collections have no live records yet.
 */
export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const orgRef = ctx.db.collection("organizations").doc(ctx.orgId);

  const [ordersSnap, leadsSnap, convsSnap, rulesSnap, accountsSnap] = await Promise.all([
    orgRef.collection("orders").get(),
    orgRef.collection("leads").get(),
    orgRef.collection("conversations").get(),
    orgRef.collection("automationRules").get(),
    orgRef.collection("socialAccounts").get(),
  ]);

  let totalRevenueInr = 0;
  let paidOrdersCount = 0;
  const channelRevenue: Record<string, number> = {
    WhatsApp: 0,
    Instagram: 0,
    Facebook: 0,
    Manual: 0,
  };

  for (const doc of ordersSnap.docs) {
    const data = doc.data();
    const amount = Number(data.amountInr ?? 0);
    const status = String(data.status ?? "new");
    const channel = String(data.channel ?? "Manual");
    if (status === "paid" || status === "delivered") {
      paidOrdersCount += 1;
      totalRevenueInr += Number.isFinite(amount) ? amount : 0;
      channelRevenue[channel] = (channelRevenue[channel] ?? 0) + (Number.isFinite(amount) ? amount : 0);
    }
  }

  const activeRulesCount = rulesSnap.docs.filter((d) => Boolean(d.data().active)).length;
  const connectedChannelsCount = accountsSnap.docs.filter(
    (d) => String(d.data().status ?? "") === "connected"
  ).length;

  return NextResponse.json({
    organizationId: ctx.orgId,
    source: "firestore_live",
    metrics: {
      connectedChannels: connectedChannelsCount,
      conversations: convsSnap.size,
      leads: leadsSnap.size,
      orders: ordersSnap.size,
      paidOrders: paidOrdersCount,
      revenueInr: totalRevenueInr,
      activeRules: activeRulesCount,
    },
    channelRevenue,
    workflowReady: {
      metaWebhookConfigured: Boolean(process.env.META_APP_ID && process.env.META_VERIFY_TOKEN),
      whatsappConfigured: Boolean(
        process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
      ),
      aiConfigured: Boolean(process.env.OPENAI_API_KEY),
    },
  });
}
