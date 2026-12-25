import { decryptSecret } from "@social/core/crypto";
import { getAdminFirestore } from "@/lib/firebase-admin";

export interface OutboundSendResult {
  status: "sent" | "permission_required" | "provider_error";
  externalMessageId?: string;
  error?: string;
  apiVersion: string;
}

function getGraphVersion(): string {
  return process.env.META_GRAPH_API_VERSION?.trim() || "v27.0";
}

export async function resolveOrgWhatsAppCredentials(orgId?: string): Promise<{
  phoneNumberId: string;
  accessToken: string;
}> {
  let phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || "";
  let accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim() || "";

  if (!orgId) return { phoneNumberId, accessToken };
  const db = getAdminFirestore();
  if (!db) return { phoneNumberId, accessToken };

  try {
    const doc = await db
      .collection("organizations")
      .doc(orgId)
      .collection("channels")
      .doc("whatsapp")
      .get();
    if (!doc.exists) return { phoneNumberId, accessToken };
    const data = doc.data() as Record<string, unknown>;
    if (typeof data.phoneNumberId === "string" && data.phoneNumberId.trim()) {
      phoneNumberId = data.phoneNumberId.trim();
    }
    const encKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() || "";
    if (typeof data.encryptedToken === "string" && data.encryptedToken && encKey) {
      try {
        accessToken = decryptSecret(data.encryptedToken, encKey);
      } catch {
        // Keep env fallback if decryption fails
      }
    }
  } catch {
    // Keep env fallback
  }
  return { phoneNumberId, accessToken };
}

/**
 * Official WhatsApp Business Cloud API text sender.
 * Never fakes a sent result when credentials are missing.
 */
export async function sendWhatsAppText(params: {
  orgId?: string;
  phoneNumberId?: string;
  accessToken?: string;
  to: string;
  text: string;
}): Promise<OutboundSendResult> {
  const apiVersion = getGraphVersion();
  const resolved = await resolveOrgWhatsAppCredentials(params.orgId);
  const phoneNumberId = params.phoneNumberId || resolved.phoneNumberId;
  const accessToken = params.accessToken || resolved.accessToken;

  if (!phoneNumberId || !accessToken) {
    return {
      status: "permission_required",
      apiVersion,
      error: "WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN is not configured yet.",
    };
  }

  try {
    const res = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: params.to,
        type: "text",
        text: { preview_url: false, body: params.text },
      }),
    });
    const data = (await res.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        status: "provider_error",
        apiVersion,
        error: data.error?.message || `WhatsApp API returned HTTP ${res.status}`,
      };
    }
    return {
      status: "sent",
      apiVersion,
      externalMessageId: data.messages?.[0]?.id,
    };
  } catch (err) {
    return {
      status: "provider_error",
      apiVersion,
      error: err instanceof Error ? err.message : "Network error sending WhatsApp message.",
    };
  }
}

/**
 * Official Instagram public comment reply sender.
 */
export async function replyInstagramComment(params: {
  commentId: string;
  accessToken?: string;
  text: string;
}): Promise<OutboundSendResult> {
  const apiVersion = getGraphVersion();
  const accessToken = params.accessToken?.trim();
  if (!accessToken) {
    return {
      status: "permission_required",
      apiVersion,
      error: "Instagram Professional OAuth token is required to reply to comments.",
    };
  }

  try {
    const res = await fetch(`https://graph.facebook.com/${apiVersion}/${params.commentId}/replies`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message: params.text }),
    });
    const data = (await res.json()) as { id?: string; error?: { message?: string } };
    if (!res.ok) {
      return {
        status: "provider_error",
        apiVersion,
        error: data.error?.message || `Instagram API returned HTTP ${res.status}`,
      };
    }
    return { status: "sent", apiVersion, externalMessageId: data.id };
  } catch (err) {
    return {
      status: "provider_error",
      apiVersion,
      error: err instanceof Error ? err.message : "Network error replying to Instagram comment.",
    };
  }
}

/**
 * Official Instagram private reply (Comment-to-DM).
 */
export async function sendInstagramPrivateReply(params: {
  igUserId: string;
  commentId: string;
  accessToken?: string;
  text: string;
}): Promise<OutboundSendResult> {
  const apiVersion = getGraphVersion();
  const accessToken = params.accessToken?.trim();
  if (!accessToken) {
    return {
      status: "permission_required",
      apiVersion,
      error: "Instagram Messaging permission & OAuth token are required for Comment-to-DM.",
    };
  }

  try {
    const res = await fetch(`https://graph.facebook.com/${apiVersion}/${params.igUserId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        recipient: { comment_id: params.commentId },
        message: { text: params.text },
      }),
    });
    const data = (await res.json()) as { message_id?: string; error?: { message?: string } };
    if (!res.ok) {
      return {
        status: "provider_error",
        apiVersion,
        error: data.error?.message || `Instagram DM API returned HTTP ${res.status}`,
      };
    }
    return { status: "sent", apiVersion, externalMessageId: data.message_id };
  } catch (err) {
    return {
      status: "provider_error",
      apiVersion,
      error: err instanceof Error ? err.message : "Network error sending Instagram private reply.",
    };
  }
}

/**
 * Official WhatsApp Cloud API template sender (adapted from MIT whatsapp-cloud-api-ts pattern).
 * Required for outbound reminders, order confirmations & follow-ups outside the 24h window.
 */
export async function sendWhatsAppTemplate(params: {
  orgId?: string;
  phoneNumberId?: string;
  accessToken?: string;
  to: string;
  templateName: string;
  languageCode?: string;
  bodyParameters?: string[];
}): Promise<OutboundSendResult> {
  const apiVersion = getGraphVersion();
  const resolved = await resolveOrgWhatsAppCredentials(params.orgId);
  const phoneNumberId = params.phoneNumberId || resolved.phoneNumberId;
  const accessToken = params.accessToken || resolved.accessToken;

  if (!phoneNumberId || !accessToken) {
    return {
      status: "permission_required",
      apiVersion,
      error: "WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN is not configured yet.",
    };
  }

  const components =
    params.bodyParameters && params.bodyParameters.length > 0
      ? [
          {
            type: "body",
            parameters: params.bodyParameters.map((text) => ({ type: "text", text })),
          },
        ]
      : undefined;

  try {
    const res = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: params.to,
        type: "template",
        template: {
          name: params.templateName,
          language: { code: params.languageCode || "en_US" },
          ...(components ? { components } : {}),
        },
      }),
    });
    const data = (await res.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        status: "provider_error",
        apiVersion,
        error: data.error?.message || `WhatsApp template API returned HTTP ${res.status}`,
      };
    }
    return { status: "sent", apiVersion, externalMessageId: data.messages?.[0]?.id };
  } catch (err) {
    return {
      status: "provider_error",
      apiVersion,
      error: err instanceof Error ? err.message : "Network error sending WhatsApp template.",
    };
  }
}

/**
 * Official WhatsApp Cloud API interactive quick-reply buttons (up to 3 buttons).
 * Adapted from MIT whatsapp-api-js pattern for order confirmations & human handoff.
 */
export async function sendWhatsAppInteractiveButtons(params: {
  phoneNumberId?: string;
  accessToken?: string;
  to: string;
  bodyText: string;
  buttons: Array<{ id: string; title: string }>;
}): Promise<OutboundSendResult> {
  const apiVersion = getGraphVersion();
  const phoneNumberId = params.phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const accessToken = params.accessToken || process.env.WHATSAPP_ACCESS_TOKEN?.trim();

  if (!phoneNumberId || !accessToken) {
    return {
      status: "permission_required",
      apiVersion,
      error: "WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN is not configured yet.",
    };
  }

  const trimmedButtons = params.buttons.slice(0, 3).map((b) => ({
    type: "reply",
    reply: { id: b.id.slice(0, 256), title: b.title.slice(0, 20) },
  }));

  try {
    const res = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: params.to,
        type: "interactive",
        interactive: {
          type: "button",
          body: { text: params.bodyText },
          action: { buttons: trimmedButtons },
        },
      }),
    });
    const data = (await res.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        status: "provider_error",
        apiVersion,
        error: data.error?.message || `WhatsApp interactive API returned HTTP ${res.status}`,
      };
    }
    return { status: "sent", apiVersion, externalMessageId: data.messages?.[0]?.id };
  } catch (err) {
    return {
      status: "provider_error",
      apiVersion,
      error: err instanceof Error ? err.message : "Network error sending interactive buttons.",
    };
  }
}

/**
 * Mark an inbound WhatsApp message as read (blue double-tick).
 */
export async function markWhatsAppRead(params: {
  phoneNumberId?: string;
  accessToken?: string;
  messageId: string;
}): Promise<boolean> {
  const apiVersion = getGraphVersion();
  const phoneNumberId = params.phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const accessToken = params.accessToken || process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  if (!phoneNumberId || !accessToken || !params.messageId) return false;

  try {
    const res = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        status: "read",
        message_id: params.messageId,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Rotate public Instagram comment reply variants (adapted from MIT conversa/instadm pattern)
 * to avoid identical repetitive replies.
 */
export function pickReplyVariant(variants: string[], fallback: string): string {
  const clean = variants.map((v) => v.trim()).filter(Boolean);
  if (clean.length === 0) return fallback;
  const idx = Math.floor(Math.random() * clean.length);
  return clean[idx] ?? fallback;
}
