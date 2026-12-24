/**
 * Official Meta WhatsApp Business App Coexistence helpers.
 * Supports running the same WhatsApp Business number on BOTH the mobile app
 * and Cloud API via Embedded Signup + `smb_message_echoes` webhook sync.
 */

export interface CoexistenceEchoEvent {
  dedupeKey: string;
  phoneNumberId: string;
  from: string;
  to: string;
  messageId: string;
  timestamp: string;
  type: string;
  text: string;
  source: "whatsapp_mobile_app";
}

export interface WhatsAppWebhookEntry {
  id?: string;
  changes?: Array<{
    field?: string;
    value?: {
      metadata?: { phone_number_id?: string; display_phone_number?: string };
      messages?: Array<{
        id?: string;
        from?: string;
        type?: string;
        timestamp?: string;
        text?: { body?: string };
      }>;
      message_echoes?: Array<{
        id?: string;
        from?: string;
        to?: string;
        type?: string;
        timestamp?: string;
        text?: { body?: string };
      }>;
    };
  }>;
}

export function normalizeWhatsAppWebhookEvents(entries: WhatsAppWebhookEntry[]) {
  const dedupeKeys: string[] = [];
  const echoes: CoexistenceEchoEvent[] = [];
  const inboundCountRef = { count: 0 };
  const fieldsSeen = new Set<string>();

  for (const entry of entries) {
    for (const change of entry.changes ?? []) {
      const field = change.field ?? "messages";
      fieldsSeen.add(field);
      const phoneId = change.value?.metadata?.phone_number_id ?? "unknown_phone";

      // 1. Standard inbound customer messages
      for (const msg of change.value?.messages ?? []) {
        if (msg.id) {
          dedupeKeys.push(`whatsapp:message:${phoneId}:${msg.id}`);
          inboundCountRef.count += 1;
        }
      }

      // 2. Coexistence `smb_message_echoes`: manual replies typed on the mobile WhatsApp Business App
      if (field === "smb_message_echoes" || (change.value?.message_echoes?.length ?? 0) > 0) {
        for (const echo of change.value?.message_echoes ?? []) {
          if (!echo.id) continue;
          const dedupeKey = `whatsapp:echo:${phoneId}:${echo.id}`;
          dedupeKeys.push(dedupeKey);
          echoes.push({
            dedupeKey,
            phoneNumberId: phoneId,
            from: echo.from ?? change.value?.metadata?.display_phone_number ?? "",
            to: echo.to ?? "",
            messageId: echo.id,
            timestamp: echo.timestamp ?? "",
            type: echo.type ?? "text",
            text: echo.text?.body ?? "",
            source: "whatsapp_mobile_app",
          });
        }
      }
    }
  }

  return {
    dedupeKeys,
    echoes,
    inboundMessages: inboundCountRef.count,
    fieldsSeen: Array.from(fieldsSeen),
  };
}

export function getCoexistenceSignupConfig(appUrl: string) {
  const appId = process.env.META_APP_ID?.trim() || "";
  const configId = process.env.WHATSAPP_EMBEDDED_SIGNUP_CONFIG_ID?.trim() || "";
  const graphVersion = process.env.META_GRAPH_API_VERSION?.trim() || "v27.0";
  const redirectUri = `${appUrl.replace(/\/$/, "")}/api/meta/oauth/callback`;

  const configured = Boolean(appId && configId);
  const extras = JSON.stringify({
    setup: { featureType: "whatsapp_business_app_onboarding" },
  });

  const embeddedSignupUrl = configured
    ? `https://www.facebook.com/${graphVersion}/dialog/oauth?client_id=${encodeURIComponent(
        appId
      )}&config_id=${encodeURIComponent(configId)}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}&response_type=code&extras=${encodeURIComponent(extras)}`
    : null;

  return {
    configured,
    missingKeys: [
      ...(appId ? [] : ["META_APP_ID"]),
      ...(configId ? [] : ["WHATSAPP_EMBEDDED_SIGNUP_CONFIG_ID"]),
    ],
    featureType: "whatsapp_business_app_onboarding",
    requiredWebhookFields: ["messages", "smb_message_echoes", "smb_app_state_sync", "history"],
    embeddedSignupUrl,
  };
}
