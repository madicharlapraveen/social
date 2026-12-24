export type AutomationMode = "off" | "suggest_only" | "approval_required" | "controlled_auto";
export type KeywordMatchType = "contains" | "exact" | "phrase" | "all_keywords";

export interface AutomationRule {
  id: string;
  name: string;
  active: boolean;
  platform: "Instagram" | "Facebook";
  mode: AutomationMode;
  matchType: KeywordMatchType;
  keywords: string[];
  excludeTerms: string[];
  publicReplyTemplate: string;
  privateReplyTemplate: string;
  cooldownMinutes: number;
  dailyCap: number;
  createLead: boolean;
}

export const SENSITIVE_ESCALATION_TERMS = [
  "complaint",
  "refund",
  "legal",
  "lawyer",
  "scam",
  "diagnosis",
  "medicine",
  "dosage",
  "bleeding",
  "emergency",
] as const;

export interface AutomationEvalInput {
  rule: AutomationRule;
  commentText: string;
  isSuppressed?: boolean;
  withinCooldown?: boolean;
  dailyCount?: number;
  canSendPrivateReply?: boolean;
}

export interface AutomationEvalResult {
  action: "skip" | "escalate_human" | "draft_reply" | "send_auto_reply";
  matchedKeywords: string[];
  reason: string;
  sendPublicReply: boolean;
  sendPrivateReply: boolean;
  shouldCreateLead: boolean;
}

export function evaluateAutomationRule(input: AutomationEvalInput): AutomationEvalResult {
  const { rule, commentText } = input;
  const normalized = commentText.trim().toLowerCase();

  if (!rule.active || rule.mode === "off") {
    return {
      action: "skip",
      matchedKeywords: [],
      reason: "Rule is paused or turned off.",
      sendPublicReply: false,
      sendPrivateReply: false,
      shouldCreateLead: false,
    };
  }

  if (input.isSuppressed) {
    return {
      action: "skip",
      matchedKeywords: [],
      reason: "Contact is on the suppression / opt-out list.",
      sendPublicReply: false,
      sendPrivateReply: false,
      shouldCreateLead: false,
    };
  }

  // Always escalate sensitive, refund, legal, or healthcare-advice requests to a human
  const escalatedTerm = SENSITIVE_ESCALATION_TERMS.find((term) => normalized.includes(term));
  if (escalatedTerm) {
    return {
      action: "escalate_human",
      matchedKeywords: [escalatedTerm],
      reason: `Escalated to human due to sensitive term "${escalatedTerm}".`,
      sendPublicReply: false,
      sendPrivateReply: false,
      shouldCreateLead: false,
    };
  }

  if (input.withinCooldown) {
    return {
      action: "skip",
      matchedKeywords: [],
      reason: `Contact is within the ${rule.cooldownMinutes}-minute cooldown window.`,
      sendPublicReply: false,
      sendPrivateReply: false,
      shouldCreateLead: false,
    };
  }

  if (typeof input.dailyCount === "number" && input.dailyCount >= rule.dailyCap) {
    return {
      action: "skip",
      matchedKeywords: [],
      reason: `Rule reached daily cap (${rule.dailyCap}).`,
      sendPublicReply: false,
      sendPrivateReply: false,
      shouldCreateLead: false,
    };
  }

  const excluded = rule.excludeTerms.find(
    (term) => term.trim() && normalized.includes(term.trim().toLowerCase())
  );
  if (excluded) {
    return {
      action: "skip",
      matchedKeywords: [],
      reason: `Excluded term "${excluded}" matched.`,
      sendPublicReply: false,
      sendPrivateReply: false,
      shouldCreateLead: false,
    };
  }

  const cleanKeywords = rule.keywords.map((k) => k.trim().toLowerCase()).filter(Boolean);
  let matchedKeywords: string[] = [];

  if (rule.matchType === "exact") {
    if (cleanKeywords.includes(normalized)) matchedKeywords = [normalized];
  } else if (rule.matchType === "all_keywords") {
    const allMatch = cleanKeywords.length > 0 && cleanKeywords.every((kw) => normalized.includes(kw));
    if (allMatch) matchedKeywords = cleanKeywords;
  } else {
    matchedKeywords = cleanKeywords.filter((kw) => normalized.includes(kw));
  }

  if (matchedKeywords.length === 0) {
    return {
      action: "skip",
      matchedKeywords: [],
      reason: "No configured trigger keywords matched.",
      sendPublicReply: false,
      sendPrivateReply: false,
      shouldCreateLead: false,
    };
  }

  const allowPrivate = Boolean(input.canSendPrivateReply && rule.privateReplyTemplate.trim());

  if (rule.mode === "controlled_auto") {
    return {
      action: "send_auto_reply",
      matchedKeywords,
      reason: allowPrivate
        ? "Matched rule in controlled auto mode (public + private reply permitted)."
        : "Matched rule in controlled auto mode (public reply only; private DM permission required).",
      sendPublicReply: Boolean(rule.publicReplyTemplate.trim()),
      sendPrivateReply: allowPrivate,
      shouldCreateLead: rule.createLead,
    };
  }

  return {
    action: "draft_reply",
    matchedKeywords,
    reason:
      rule.mode === "approval_required"
        ? "Draft queued for human approval before sending."
        : "Suggest-only mode: AI/rule prepared a draft for staff review.",
    sendPublicReply: Boolean(rule.publicReplyTemplate.trim()),
    sendPrivateReply: allowPrivate,
    shouldCreateLead: rule.createLead,
  };
}
