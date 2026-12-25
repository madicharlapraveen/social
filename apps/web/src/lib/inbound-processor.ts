import {
  evaluateAutomationRule,
  type AutomationRule,
} from "@social/core";
import { getAdminFirestore } from "@/lib/firebase-admin";
import { generateGroundedCustomerReply } from "@/lib/ai-reply-agent";
import { deductOrgCredits, refundOrgCredits } from "@/lib/credits-ledger";
import { sendWhatsAppText } from "@/lib/meta-sender";

export interface InboundMessageEvent {
  organizationId: string;
  channel: "whatsapp" | "instagram";
  eventType: "comment" | "message";
  dedupeKey: string;
  contactId: string;
  contactName: string;
  text: string;
  sourceLabel: string;
  occurredAt?: string;
}

export interface InboundProcessResult {
  deduplicated: boolean;
  threadId: string;
  action: "skip" | "escalate_human" | "draft_reply" | "send_auto_reply" | "opted_out";
  reason: string;
  leadCreated: boolean;
  runId?: string;
}

const DEFAULT_FALLBACK_RULE: AutomationRule = {
  id: "default-enquiry",
  name: "General WhatsApp & IG Enquiry",
  active: true,
  platform: "Instagram",
  mode: "approval_required",
  matchType: "contains",
  keywords: ["price", "cost", "timings", "hours", "slot", "book", "checkup", "details", "hi", "hello"],
  excludeTerms: ["spam"],
  publicReplyTemplate: "Thanks for reaching out — we drafted a reply for review.",
  privateReplyTemplate: "Hi! Share your preferred day or service and our team will confirm from our schedule.",
  cooldownMinutes: 30,
  dailyCap: 100,
  createLead: true,
};

function isOptOutText(text: string): boolean {
  const clean = text.trim().toLowerCase();
  return clean === "stop" || clean === "unsubscribe" || clean === "opt out" || clean === "optout";
}

/**
 * Transactional backend inbound processor:
 * 1. Deduplicates event via `webhookEvents/{dedupeKey}`
 * 2. Honors STOP opt-out into `suppression/{contactId}`
 * 3. Stores normalized thread + message in Firestore
 * 4. Runs `@social/core` guardrail engine (`evaluateAutomationRule`)
 * 5. Writes `automationRuns` audit record and optional `leads` record
 */
export async function processInboundEvent(event: InboundMessageEvent): Promise<InboundProcessResult> {
  const db = getAdminFirestore();
  if (!db) {
    throw new Error("Firebase Admin Firestore is not configured.");
  }

  const now = event.occurredAt ?? new Date().toISOString();
  const safeDedupeId = event.dedupeKey.replace(/[^a-zA-Z0-9._:-]/g, "_").slice(0, 180);
  const orgRef = db.collection("organizations").doc(event.organizationId);
  const dedupeRef = orgRef.collection("webhookEvents").doc(safeDedupeId);
  const threadId = `${event.channel}_${event.contactId.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

  // 1. Atomic deduplication lock
  const alreadyExists = await db.runTransaction(async (tx) => {
    const snap = await tx.get(dedupeRef);
    if (snap.exists) return true;
    tx.set(dedupeRef, {
      dedupeKey: event.dedupeKey,
      channel: event.channel,
      eventType: event.eventType,
      receivedAt: now,
    });
    return false;
  });

  if (alreadyExists) {
    return {
      deduplicated: true,
      threadId,
      action: "skip",
      reason: "Duplicate webhook event ignored safely.",
      leadCreated: false,
    };
  }

  const suppressionRef = orgRef.collection("suppression").doc(event.contactId);
  const threadRef = orgRef.collection("inboxThreads").doc(threadId);
  const messageRef = threadRef.collection("messages").doc();

  // 2. Immediate STOP / opt-out handling
  if (isOptOutText(event.text)) {
    await suppressionRef.set({ contactId: event.contactId, channel: event.channel, optedOutAt: now });
    await threadRef.set(
      {
        id: threadId,
        organizationId: event.organizationId,
        channel: event.channel,
        contactId: event.contactId,
        contactName: event.contactName,
        status: "opted_out",
        lastMessagePreview: event.text.slice(0, 120),
        updatedAt: now,
      },
      { merge: true }
    );
    return {
      deduplicated: false,
      threadId,
      action: "opted_out",
      reason: "Contact sent STOP — added to suppression list.",
      leadCreated: false,
    };
  }

  const suppressionSnap = await suppressionRef.get();

  // 3. Save thread + incoming message
  await threadRef.set(
    {
      id: threadId,
      organizationId: event.organizationId,
      channel: event.channel,
      contactId: event.contactId,
      contactName: event.contactName,
      status: "open",
      unread: true,
      lastMessagePreview: event.text.slice(0, 120),
      updatedAt: now,
    },
    { merge: true }
  );

  await messageRef.set({
    id: messageRef.id,
    direction: "inbound",
    eventType: event.eventType,
    text: event.text,
    createdAt: now,
  });

  await orgRef.collection("messages").add({
    channel: event.channel,
    direction: "incoming",
    from: event.contactId,
    to: "WhatsApp Bot",
    triggeredVia: "Webhook",
    status: "received",
    text: event.text,
    createdAt: now,
  });

  const waConfigSnap =
    event.channel === "whatsapp"
      ? await orgRef.collection("channels").doc("whatsapp").get()
      : null;
  const waAuto = (waConfigSnap?.exists ? waConfigSnap.data()?.automation : null) as
    | Record<string, unknown>
    | null;
  const aiEnabled = waAuto?.aiAutoReply !== false;
  const defaultMode = String(waAuto?.defaultMode ?? "approval_required");
  const coexistencePause = waAuto?.coexistencePhonePause !== false;
  const fallbackMessage = String(waAuto?.fallbackMessage ?? "").trim();
  const threadSnap = await threadRef.get();
  const humanPausedUntil = String(threadSnap.data()?.humanPausedUntil ?? "");
  const isHumanPaused =
    coexistencePause && humanPausedUntil && new Date(humanPausedUntil).getTime() > Date.now();

  let withinOperatingHours = true;
  if (waAuto?.operatingHoursEnabled) {
    const istNow = new Date(Date.now() + 330 * 60 * 1000);
    const hhmm = istNow.toISOString().slice(11, 16);
    const start = String(waAuto.operatingStart ?? "09:00");
    const end = String(waAuto.operatingEnd ?? "21:00");
    withinOperatingHours = hhmm >= start && hhmm <= end;
  }

  // 4. Evaluate guardrail engine
  const evaluation = evaluateAutomationRule({
    rule: {
      ...DEFAULT_FALLBACK_RULE,
      mode:
        defaultMode === "controlled_auto"
          ? "controlled_auto"
          : defaultMode === "suggest_only"
            ? "suggest_only"
            : "approval_required",
    },
    commentText: event.text,
    isSuppressed: suppressionSnap.exists,
    canSendPrivateReply:
      aiEnabled && withinOperatingHours && !isHumanPaused && defaultMode === "controlled_auto",
  });

  const nextThreadStatus =
    evaluation.action === "escalate_human"
      ? "needs_human"
      : evaluation.action === "draft_reply"
        ? "pending_approval"
        : "open";

  // 5. Generate AI reply draft (Gemini 3.5 Flash Lite + OpenAI fallback) grounded in Catalog, Knowledge, Memory & recent thread
  let draftReply: string | null = null;
  let aiProvider = "local_template";
  if (
    aiEnabled &&
    withinOperatingHours &&
    !isHumanPaused &&
    (evaluation.action === "draft_reply" || evaluation.action === "send_auto_reply")
  ) {
    const [orgSnap, catalogSnap, docsSnap, memSnap, rulesSnap, historySnap] = await Promise.all([
      orgRef.get(),
      orgRef.collection("catalog").limit(30).get(),
      orgRef.collection("knowledgeDocs").limit(10).get(),
      orgRef.collection("knowledgeMemory").limit(15).get(),
      orgRef.collection("automationRules").limit(12).get(),
      threadRef.collection("messages").orderBy("createdAt", "desc").limit(6).get(),
    ]);
    const businessName = String(orgSnap.data()?.name ?? "Social by Aispace");
    const catalogSummary = catalogSnap.docs.map((d) => {
      const data = d.data();
      return `${String(data.name ?? "")} — ₹${Number(data.price ?? 0).toLocaleString("en-IN")} (${String(data.stock ?? "in_stock").replace("_", " ")})`;
    });
    const knowledgeTexts = [
      ...docsSnap.docs.map(
        (d) => `${String(d.data().title ?? "")}: ${String(d.data().content ?? "")}`
      ),
      ...memSnap.docs.map((m) => `Memory fact: ${String(m.data().fact ?? "")}`),
    ].filter(Boolean);
    const ruleSummary = rulesSnap.docs
      .map((r) => String(r.data().name ?? ""))
      .filter(Boolean);
    const recentHistory = historySnap.docs
      .map((m) => {
        const d = m.data();
        return {
          role: d.direction === "inbound" ? ("customer" as const) : ("agent" as const),
          text: String(d.text ?? ""),
        };
      })
      .reverse();

    const aiResult = await generateGroundedCustomerReply({
      businessName,
      channel: event.channel === "whatsapp" ? "WhatsApp" : "Instagram",
      customerMessage: event.text,
      knowledgeTexts,
      catalogSummary,
      ruleSummary: ruleSummary.length > 0 ? ruleSummary : [DEFAULT_FALLBACK_RULE.name],
      recentHistory,
    });
    if (aiResult.usedLlm) {
      const charge = await deductOrgCredits({
        orgId: event.organizationId,
        action: "ai_text_reply",
        description: `${event.channel === "whatsapp" ? "WhatsApp" : "Instagram"} AI reply`,
      });
      if (charge.ok) {
        draftReply = aiResult.replyText;
        aiProvider = aiResult.provider;
      } else {
        draftReply = null;
        aiProvider = "insufficient_credits";
      }
    } else {
      draftReply = fallbackMessage || DEFAULT_FALLBACK_RULE.privateReplyTemplate;
      aiProvider = aiResult.provider;
    }
  }

  // Live auto-send on WhatsApp when controlled_auto is active
  if (
    event.channel === "whatsapp" &&
    evaluation.action === "send_auto_reply" &&
    draftReply &&
    !isHumanPaused
  ) {
    const sendRes = await sendWhatsAppText({
      orgId: event.organizationId,
      to: event.contactId,
      text: draftReply,
    });
    const outNow = new Date().toISOString();
    await threadRef.collection("messages").add({
      direction: "outbound",
      text: draftReply,
      deliveryStatus: sendRes.status,
      externalMessageId: sendRes.externalMessageId ?? null,
      createdAt: outNow,
    });
    await orgRef.collection("messages").add({
      channel: "whatsapp",
      direction: "outgoing",
      from: "WhatsApp Bot",
      to: event.contactId,
      triggeredVia: `AI (${aiProvider})`,
      status: sendRes.status === "sent" ? "sent" : "failed",
      text: draftReply,
      createdAt: outNow,
    });
    if (sendRes.status !== "sent" && aiProvider !== "local_template") {
      await refundOrgCredits({
        orgId: event.organizationId,
        amount: 1,
        reason: sendRes.error || "WhatsApp auto-reply send failed",
      }).catch(() => null);
    }
  }

  await threadRef.set(
    {
      status: nextThreadStatus,
      draftReply,
      aiProvider,
      escalationReason: evaluation.action === "escalate_human" ? evaluation.reason : null,
      updatedAt: now,
    },
    { merge: true }
  );

  // 5. Write audit run log
  const runRef = orgRef.collection("automationRuns").doc();
  await runRef.set({
    id: runRef.id,
    threadId,
    channel: event.channel,
    dedupeKey: event.dedupeKey,
    action: evaluation.action,
    reason: evaluation.reason,
    matchedKeywords: evaluation.matchedKeywords,
    createdAt: now,
  });

  // 6. Optional voluntary CRM lead capture
  let leadCreated = false;
  if (evaluation.shouldCreateLead) {
    const leadRef = orgRef.collection("leads").doc(`lead_${threadId}`);
    await leadRef.set(
      {
        id: leadRef.id,
        organizationId: event.organizationId,
        name: event.contactName,
        source: event.sourceLabel,
        enquiry: event.text.slice(0, 240),
        stage: "New",
        assignedTo: "Unassigned",
        updatedAt: now,
      },
      { merge: true }
    );
    leadCreated = true;
  }

  return {
    deduplicated: false,
    threadId,
    action: evaluation.action,
    reason: evaluation.reason,
    leadCreated,
    runId: runRef.id,
  };
}
