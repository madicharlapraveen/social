import { NextResponse } from "next/server";
import { encryptSecret } from "@social/core/crypto";
import { resolveVerifiedOrg } from "@/lib/org-context";
import { getCoexistenceSignupConfig } from "@/lib/meta-coexistence";

export interface WhatsAppChannelConfig {
  connected: boolean;
  connectionType: "coexistence" | "cloud_api";
  phoneNumberId: string;
  wabaId: string;
  displayPhone: string;
  tokenLast4: string;
  automation: {
    aiAutoReply: boolean;
    coexistencePhonePause: boolean;
    autoCreateLead: boolean;
    defaultMode: "controlled_auto" | "approval_required" | "suggest_only";
    welcomeReply: string;
    operatingHoursEnabled?: boolean;
    operatingStart?: string;
    operatingEnd?: string;
    fallbackMessage?: string;
    aiEngine?: "gemini" | "openai" | "flowise";
    flowiseUrl?: string;
  };
  updatedAt: string;
}

export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  const webhookUrl = `${appUrl.replace(/\/$/, "")}/api/whatsapp/webhook`;
  const coexistence = getCoexistenceSignupConfig(appUrl);

  const doc = await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("channels")
    .doc("whatsapp")
    .get();

  const data = doc.exists ? (doc.data() as Record<string, unknown>) : null;
  const config: WhatsAppChannelConfig | null = data
    ? {
        connected: Boolean(data.connected),
        connectionType:
          data.connectionType === "coexistence" ? "coexistence" : "cloud_api",
        phoneNumberId: String(data.phoneNumberId ?? ""),
        wabaId: String(data.wabaId ?? ""),
        displayPhone: String(data.displayPhone ?? ""),
        tokenLast4: String(data.tokenLast4 ?? ""),
        automation: {
          aiAutoReply: Boolean((data.automation as Record<string, unknown>)?.aiAutoReply ?? true),
          coexistencePhonePause: Boolean(
            (data.automation as Record<string, unknown>)?.coexistencePhonePause ?? true
          ),
          autoCreateLead: Boolean(
            (data.automation as Record<string, unknown>)?.autoCreateLead ?? true
          ),
          defaultMode:
            ((data.automation as Record<string, unknown>)?.defaultMode as
              | "controlled_auto"
              | "approval_required"
              | "suggest_only") || "approval_required",
          welcomeReply: String(
            (data.automation as Record<string, unknown>)?.welcomeReply ??
              "Thanks for messaging us on WhatsApp. How can we help you today?"
          ),
          operatingHoursEnabled: Boolean(
            (data.automation as Record<string, unknown>)?.operatingHoursEnabled ?? false
          ),
          operatingStart: String(
            (data.automation as Record<string, unknown>)?.operatingStart ?? "09:00"
          ),
          operatingEnd: String(
            (data.automation as Record<string, unknown>)?.operatingEnd ?? "21:00"
          ),
          fallbackMessage: String(
            (data.automation as Record<string, unknown>)?.fallbackMessage ??
              "Thanks for reaching out! A team member will follow up with you shortly."
          ),
          aiEngine:
            ((data.automation as Record<string, unknown>)?.aiEngine as
              | "gemini"
              | "openai"
              | "flowise") || "gemini",
          flowiseUrl: String((data.automation as Record<string, unknown>)?.flowiseUrl ?? ""),
        },
        updatedAt: String(data.updatedAt ?? ""),
      }
    : null;

  return NextResponse.json({
    organizationId: ctx.orgId,
    webhookUrl,
    coexistence,
    encryptionReady: Boolean(process.env.TOKEN_ENCRYPTION_KEY?.trim()),
    config,
  });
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

  const connectionType =
    body.connectionType === "coexistence" ? "coexistence" : "cloud_api";
  const phoneNumberId = String(body.phoneNumberId ?? "").trim();
  const wabaId = String(body.wabaId ?? "").trim();
  const displayPhone = String(body.displayPhone ?? "").trim();
  const accessToken = String(body.accessToken ?? "").trim();

  const channelRef = ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("channels")
    .doc("whatsapp");
  const existingSnap = await channelRef.get();
  const existingData = existingSnap.exists ? (existingSnap.data() as Record<string, unknown>) : null;
  const hasSavedToken = Boolean(existingData?.encryptedToken);

  if (connectionType === "cloud_api" && (!phoneNumberId || !wabaId || (!accessToken && !hasSavedToken))) {
    return NextResponse.json(
      { error: "Phone Number ID, WABA ID, and Access Token are required for Cloud API setup." },
      { status: 400 }
    );
  }

  let encryptedToken = "";
  let tokenLast4 = "";
  if (accessToken) {
    const encKey = process.env.TOKEN_ENCRYPTION_KEY?.trim();
    if (!encKey) {
      return NextResponse.json(
        {
          error:
            "TOKEN_ENCRYPTION_KEY is missing in apps/web/.env.local. Refusing to store an unencrypted WhatsApp token.",
        },
        { status: 503 }
      );
    }
    encryptedToken = encryptSecret(accessToken, encKey);
    tokenLast4 = accessToken.slice(-4);
  }

  const rawAuto = (body.automation ?? {}) as Record<string, unknown>;
  const defaultMode =
    rawAuto.defaultMode === "controlled_auto" || rawAuto.defaultMode === "suggest_only"
      ? rawAuto.defaultMode
      : "approval_required";

  const now = new Date().toISOString();
  const isConnected = Boolean(phoneNumberId && wabaId && (encryptedToken || hasSavedToken));

  const payload = {
    connected: isConnected,
    connectionType,
    phoneNumberId,
    wabaId,
    displayPhone,
    ...(encryptedToken ? { encryptedToken, tokenLast4 } : {}),
    automation: {
      aiAutoReply: rawAuto.aiAutoReply !== false,
      coexistencePhonePause: rawAuto.coexistencePhonePause !== false,
      autoCreateLead: rawAuto.autoCreateLead !== false,
      defaultMode,
      welcomeReply: String(
        rawAuto.welcomeReply ??
          "Thanks for messaging us on WhatsApp. How can we help you today?"
      ).trim(),
      operatingHoursEnabled: Boolean(rawAuto.operatingHoursEnabled),
      operatingStart: String(rawAuto.operatingStart ?? "09:00").trim(),
      operatingEnd: String(rawAuto.operatingEnd ?? "21:00").trim(),
      fallbackMessage: String(
        rawAuto.fallbackMessage ??
          "Thanks for reaching out! A team member will follow up with you shortly."
      ).trim(),
      aiEngine:
        rawAuto.aiEngine === "openai" || rawAuto.aiEngine === "flowise"
          ? rawAuto.aiEngine
          : "gemini",
      flowiseUrl: String(rawAuto.flowiseUrl ?? "").trim(),
    },
    updatedAt: now,
    updatedBy: ctx.uid,
  };

  await channelRef.set(payload, { merge: true });

  if (phoneNumberId) {
    await ctx.db.collection("whatsappPhoneIndex").doc(phoneNumberId).set(
      {
        orgId: ctx.orgId,
        wabaId,
        updatedAt: now,
      },
      { merge: true }
    );
  }

  // Also mirror into socialAccounts so Analytics & Channels status reflect immediately
  await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("socialAccounts")
    .doc("whatsapp_primary")
    .set(
      {
        platform: "WhatsApp",
        handle: displayPhone || phoneNumberId || "WhatsApp Business",
        status: isConnected ? "connected" : "pending_embedded_signup",
        updatedAt: now,
      },
      { merge: true }
    );

  return NextResponse.json({
    saved: true,
    organizationId: ctx.orgId,
    connected: payload.connected,
    tokenLast4,
    updatedAt: now,
  });
}

export async function DELETE(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("channels")
    .doc("whatsapp")
    .delete();

  await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("socialAccounts")
    .doc("whatsapp_primary")
    .delete();

  return NextResponse.json({ disconnected: true });
}
