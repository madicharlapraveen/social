import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";

export interface IntegrationsHubConfig {
  googleSheets: {
    webAppUrl: string;
    inboundEnabled: boolean;
    outboundTemplateName: string;
    phoneColIndex: number;
    fieldMappings: string[];
  };
  shopify: {
    storeDomain: string;
    tokenLast4: string;
    enabled: boolean;
  };
  woocommerce: {
    storeUrl: string;
    keyLast4: string;
    enabled: boolean;
  };
  apiAccess: {
    apiKey: string;
    inboundForwardingEnabled: boolean;
    inboundWebhookUrl: string;
  };
}

function defaultHubConfig(orgId: string): IntegrationsHubConfig {
  return {
    googleSheets: {
      webAppUrl: "",
      inboundEnabled: false,
      outboundTemplateName: "appointment_reminder",
      phoneColIndex: 1,
      fieldMappings: ["Full Name", "Service", "Date", "", ""],
    },
    shopify: {
      storeDomain: "",
      tokenLast4: "",
      enabled: false,
    },
    woocommerce: {
      storeUrl: "",
      keyLast4: "",
      enabled: false,
    },
    apiAccess: {
      apiKey: `ais_live_${crypto.createHash("sha256").update(orgId).digest("hex").slice(0, 24)}`,
      inboundForwardingEnabled: false,
      inboundWebhookUrl: "",
    },
  };
}

export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const snap = await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("integrations")
    .doc("hub")
    .get();

  const defaults = defaultHubConfig(ctx.orgId);
  const data = snap.exists ? (snap.data() as Partial<IntegrationsHubConfig>) : {};

  return NextResponse.json({
    organizationId: ctx.orgId,
    config: {
      googleSheets: { ...defaults.googleSheets, ...(data.googleSheets ?? {}) },
      shopify: { ...defaults.shopify, ...(data.shopify ?? {}) },
      woocommerce: { ...defaults.woocommerce, ...(data.woocommerce ?? {}) },
      apiAccess: { ...defaults.apiAccess, ...(data.apiAccess ?? {}) },
    },
  });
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

  const ref = ctx.db.collection("organizations").doc(ctx.orgId).collection("integrations").doc("hub");
  const snap = await ref.get();
  const defaults = defaultHubConfig(ctx.orgId);
  const existing = (snap.exists ? snap.data() : {}) as Partial<IntegrationsHubConfig>;

  const nextConfig: IntegrationsHubConfig = {
    googleSheets: { ...defaults.googleSheets, ...(existing.googleSheets ?? {}) },
    shopify: { ...defaults.shopify, ...(existing.shopify ?? {}) },
    woocommerce: { ...defaults.woocommerce, ...(existing.woocommerce ?? {}) },
    apiAccess: { ...defaults.apiAccess, ...(existing.apiAccess ?? {}) },
  };

  if (body.googleSheets && typeof body.googleSheets === "object") {
    const gs = body.googleSheets as Record<string, unknown>;
    nextConfig.googleSheets = {
      webAppUrl: String(gs.webAppUrl ?? nextConfig.googleSheets.webAppUrl).trim(),
      inboundEnabled: Boolean(gs.inboundEnabled ?? nextConfig.googleSheets.inboundEnabled),
      outboundTemplateName: String(
        gs.outboundTemplateName ?? nextConfig.googleSheets.outboundTemplateName
      ).trim(),
      phoneColIndex: Number(gs.phoneColIndex ?? nextConfig.googleSheets.phoneColIndex) || 1,
      fieldMappings: Array.isArray(gs.fieldMappings)
        ? gs.fieldMappings.slice(0, 5).map((x) => String(x ?? ""))
        : nextConfig.googleSheets.fieldMappings,
    };
  }

  if (body.shopify && typeof body.shopify === "object") {
    const sh = body.shopify as Record<string, unknown>;
    const rawToken = String(sh.accessToken ?? "").trim();
    nextConfig.shopify = {
      storeDomain: String(sh.storeDomain ?? nextConfig.shopify.storeDomain).trim(),
      tokenLast4: rawToken ? rawToken.slice(-4) : nextConfig.shopify.tokenLast4,
      enabled: Boolean(sh.enabled ?? nextConfig.shopify.enabled),
    };
  }

  if (body.woocommerce && typeof body.woocommerce === "object") {
    const wc = body.woocommerce as Record<string, unknown>;
    const rawKey = String(wc.consumerKey ?? "").trim();
    nextConfig.woocommerce = {
      storeUrl: String(wc.storeUrl ?? nextConfig.woocommerce.storeUrl).trim(),
      keyLast4: rawKey ? rawKey.slice(-4) : nextConfig.woocommerce.keyLast4,
      enabled: Boolean(wc.enabled ?? nextConfig.woocommerce.enabled),
    };
  }

  if (body.apiAccess && typeof body.apiAccess === "object") {
    const api = body.apiAccess as Record<string, unknown>;
    nextConfig.apiAccess = {
      apiKey: api.regenerate
        ? `ais_live_${crypto.randomBytes(16).toString("hex")}`
        : nextConfig.apiAccess.apiKey,
      inboundForwardingEnabled: Boolean(
        api.inboundForwardingEnabled ?? nextConfig.apiAccess.inboundForwardingEnabled
      ),
      inboundWebhookUrl: String(
        api.inboundWebhookUrl ?? nextConfig.apiAccess.inboundWebhookUrl
      ).trim(),
    };
  }

  await ref.set(nextConfig, { merge: true });
  return NextResponse.json({ saved: true, config: nextConfig });
}
