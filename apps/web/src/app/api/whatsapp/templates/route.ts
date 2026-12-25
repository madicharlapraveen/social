import { NextResponse } from "next/server";
import { decryptSecret } from "@social/core/crypto";
import { resolveVerifiedOrg } from "@/lib/org-context";

export interface WaTemplateButton {
  type: "QUICK_REPLY" | "PHONE_NUMBER" | "URL" | "DYNAMIC_URL" | "VOICE_CALL" | "COPY_CODE";
  text: string;
  value?: string;
}

export interface WaTemplateItem {
  id: string;
  name: string;
  category: "UTILITY" | "MARKETING";
  language: string;
  structure?: "STANDARD" | "CAROUSEL";
  headerType?: "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT" | "LOCATION";
  headerText?: string;
  bodyText: string;
  footerText?: string;
  buttons?: WaTemplateButton[];
  status: string;
  source: "meta_live" | "firestore_draft";
}

async function resolveWabaCreds(orgId: string, db: FirebaseFirestore.Firestore) {
  const doc = await db.collection("organizations").doc(orgId).collection("channels").doc("whatsapp").get();
  const data = doc.exists ? doc.data() : null;
  const wabaId = String(data?.wabaId ?? process.env.WHATSAPP_WABA_ID ?? "").trim();

  let accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim() || "";
  const encKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() || "";
  if (data?.encryptedToken && encKey) {
    try {
      accessToken = decryptSecret(String(data.encryptedToken), encKey);
    } catch {
      // Fall back to env token if decryption fails
    }
  }
  return {
    wabaId,
    accessToken,
    graphVersion: process.env.META_GRAPH_API_VERSION?.trim() || "v27.0",
  };
}

export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const { wabaId, accessToken, graphVersion } = await resolveWabaCreds(ctx.orgId, ctx.db);
  const draftSnap = await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("waTemplates")
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();

  const drafts = draftSnap.docs.map((d) => ({
    id: d.id,
    ...d.data(),
    source: "firestore_draft" as const,
  })) as WaTemplateItem[];

  if (!wabaId || !accessToken) {
    return NextResponse.json({
      metaConnected: false,
      templates: drafts,
    });
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(
        wabaId
      )}/message_templates?limit=50`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    const data = (await res.json()) as {
      data?: Array<{
        id?: string;
        name?: string;
        category?: string;
        language?: string;
        status?: string;
        components?: Array<{ type?: string; text?: string }>;
      }>;
    };

    if (!res.ok || !Array.isArray(data.data)) {
      return NextResponse.json({ metaConnected: false, templates: drafts });
    }

    const liveTemplates: WaTemplateItem[] = data.data.map((t) => ({
      id: String(t.id ?? t.name ?? ""),
      name: String(t.name ?? ""),
      category: t.category === "MARKETING" ? "MARKETING" : "UTILITY",
      language: String(t.language ?? "en_US"),
      bodyText:
        t.components?.find((c) => c.type === "BODY")?.text ?? "Template body",
      status: String(t.status ?? "PENDING"),
      source: "meta_live",
    }));

    return NextResponse.json({
      metaConnected: true,
      templates: [...liveTemplates, ...drafts],
    });
  } catch {
    return NextResponse.json({ metaConnected: false, templates: drafts });
  }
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

  const rawName = String(body.name ?? "").trim().toLowerCase();
  const name = rawName.replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
  const category = body.category === "MARKETING" ? "MARKETING" : "UTILITY";
  const language = String(body.language ?? "en_US").trim() || "en_US";
  const bodyText = String(body.bodyText ?? "").trim();

  if (!name || !bodyText) {
    return NextResponse.json(
      { error: "Template name and body text are required." },
      { status: 400 }
    );
  }

  const { wabaId, accessToken, graphVersion } = await resolveWabaCreds(ctx.orgId, ctx.db);

  const structure = body.structure === "CAROUSEL" ? "CAROUSEL" : "STANDARD";
  const headerType = String(body.headerType ?? "NONE").toUpperCase() as NonNullable<WaTemplateItem["headerType"]>;
  const headerText = String(body.headerText ?? "").trim();
  const footerText = String(body.footerText ?? "").trim();
  const buttons = Array.isArray(body.buttons) ? (body.buttons as WaTemplateButton[]) : [];

  if (wabaId && accessToken) {
    try {
      const components: Array<Record<string, unknown>> = [];
      if (headerType === "TEXT" && headerText) {
        components.push({ type: "HEADER", format: "TEXT", text: headerText });
      } else if (["IMAGE", "VIDEO", "DOCUMENT", "LOCATION"].includes(headerType)) {
        components.push({ type: "HEADER", format: headerType });
      }
      components.push({ type: "BODY", text: bodyText });
      if (footerText) {
        components.push({ type: "FOOTER", text: footerText });
      }
      if (buttons.length > 0) {
        components.push({
          type: "BUTTONS",
          buttons: buttons.map((b) => {
            if (b.type === "PHONE_NUMBER") {
              return { type: "PHONE_NUMBER", text: b.text, phone_number: b.value || "" };
            }
            if (b.type === "URL" || b.type === "DYNAMIC_URL") {
              return { type: "URL", text: b.text, url: b.value || "https://social.aispace.co.in" };
            }
            if (b.type === "COPY_CODE") {
              return { type: "COPY_CODE", example: b.value || "SAVE20" };
            }
            if (b.type === "VOICE_CALL") {
              return { type: "VOICE_CALL", text: b.text || "Call on WhatsApp" };
            }
            return { type: "QUICK_REPLY", text: b.text };
          }),
        });
      }

      const res = await fetch(
        `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(wabaId)}/message_templates`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name,
            category,
            language,
            components,
          }),
        }
      );
      const data = (await res.json()) as {
        id?: string;
        status?: string;
        error?: { message?: string };
      };

      if (!res.ok) {
        return NextResponse.json(
          { error: data.error?.message || `Meta template API returned HTTP ${res.status}` },
          { status: 400 }
        );
      }

      return NextResponse.json(
        {
          submittedToMeta: true,
          template: {
            id: String(data.id ?? name),
            name,
            category,
            language,
            bodyText,
            status: String(data.status ?? "PENDING"),
            source: "meta_live",
          },
        },
        { status: 201 }
      );
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed submitting template to Meta." },
        { status: 502 }
      );
    }
  }

  // Save draft in Firestore when WhatsApp API keys aren't connected yet
  const ref = ctx.db.collection("organizations").doc(ctx.orgId).collection("waTemplates").doc();
  const draft: WaTemplateItem & { createdAt: string } = {
    id: ref.id,
    name,
    category,
    language,
    structure,
    headerType,
    headerText,
    bodyText,
    footerText,
    buttons,
    status: "DRAFT (connect WhatsApp API to submit)",
    source: "firestore_draft",
    createdAt: new Date().toISOString(),
  };
  await ref.set(draft);

  return NextResponse.json({ submittedToMeta: false, template: draft }, { status: 201 });
}
