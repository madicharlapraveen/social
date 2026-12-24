import {
  evaluateAutomationRule,
  type AutomationRule,
} from "@social/core";
import { getAdminFirestore } from "@/lib/firebase-admin";
import { generateGroundedCustomerReply } from "@/lib/ai-reply-agent";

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

  // 4. Evaluate guardrail engine
  const evaluation = evaluateAutomationRule({
    rule: DEFAULT_FALLBACK_RULE,
    commentText: event.text,
    isSuppressed: suppressionSnap.exists,
    canSendPrivateReply: false, // live send unlocks after verified token + App Review
  });

  const nextThreadStatus =
    evaluation.action === "escalate_human"
      ? "needs_human"
      : evaluation.action === "draft_reply"
        ? "pending_approval"
        : "open";

  // 5. Generate AI reply draft (Gemini 3.5 Flash Lite + OpenAI fallback) grounded in Catalog & Knowledge
  let draftReply: string | null = null;
  let aiProvider = "local_template";
  if (evaluation.action === "draft_reply" || evaluation.action === "send_auto_reply") {
    const [orgSnap, catalogSnap, docsSnap] = await Promise.all([
      orgRef.get(),
      orgRef.collection("catalog").limit(25).get(),
      orgRef.collection("knowledgeDocs").limit(8).get(),
    ]);
    const businessName = String(orgSnap.data()?.name ?? "Social by Aispace");
    const catalogSummary = catalogSnap.docs.map((d) => {
      const data = d.data();
      return `${String(data.name ?? "")} — ₹${Number(data.price ?? 0).toLocaleString("en-IN")} (${String(data.stock ?? "in_stock").replace("_", " ")})`;
    });
    const knowledgeTexts = docsSnap.docs.map(
      (d) => `${String(d.data().title ?? "")}: ${String(d.data().content ?? "")}`
    );
    const aiResult = await generateGroundedCustomerReply({
      businessName,
      channel: event.channel === "whatsapp" ? "WhatsApp" : "Instagram",
      customerMessage: event.text,
      knowledgeTexts,
      catalogSummary,
      ruleSummary: [DEFAULT_FALLBACK_RULE.name],
    });
    draftReply = aiResult.usedLlm
      ? aiResult.replyText
      : DEFAULT_FALLBACK_RULE.privateReplyTemplate;
    aiProvider = aiResult.provider;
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
