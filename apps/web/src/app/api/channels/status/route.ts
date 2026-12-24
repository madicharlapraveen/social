import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";

/**
 * Returns connected channel workflow status so Inbox, Rules, Orders, Analytics,
 * and Simulator automatically reflect whether live channels are linked.
 */
export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const accountsSnap = await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("socialAccounts")
    .get();

  const accounts = accountsSnap.docs.map((doc) => ({
    id: doc.id,
    platform: String(doc.data().platform ?? ""),
    handle: String(doc.data().handle ?? ""),
    status: String(doc.data().status ?? "disconnected"),
    updatedAt: String(doc.data().updatedAt ?? ""),
  }));

  const envFlags = {
    whatsapp: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    instagram: Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET),
    facebook: Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET),
    webhookVerify: Boolean(process.env.META_VERIFY_TOKEN || process.env.WHATSAPP_VERIFY_TOKEN),
    aiReplies: Boolean(process.env.OPENAI_API_KEY),
    r2Storage: Boolean(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID),
  };

  return NextResponse.json({
    organizationId: ctx.orgId,
    connectedCount: accounts.filter((a) => a.status === "connected").length,
    accounts,
    workflows: {
      inboxLive: envFlags.whatsapp || envFlags.instagram,
      autoReplyLive: envFlags.aiReplies && (envFlags.whatsapp || envFlags.instagram),
      ordersReady: true,
      analyticsLive: true,
      storageReady: envFlags.r2Storage,
    },
    envFlags,
  });
}
