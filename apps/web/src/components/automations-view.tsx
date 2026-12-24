"use client";

import { useState } from "react";
import {
  ArrowRight,
  MessageSquare,
  Pause,
  Pencil,
  Play,
  Plus,
  Send,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import {
  type AutomationMode,
  type AutomationRule,
  type KeywordMatchType,
} from "@social/core";
import { PlatformIcon } from "@/components/platform-icon";
import { SimulatorView } from "@/components/simulator-view";

interface AutomationsViewProps {
  rules: AutomationRule[];
  onToggleRule: (id: string) => void;
  onUpdateMode: (id: string, mode: AutomationMode) => void;
  onAddRule: (rule: AutomationRule) => void;
}

interface SuggestedPlainRule {
  id: string;
  text: string;
  modeLabel: "Acts on its own" | "Checks with you" | "Held back" | "Follow-ups" | "Instructions";
  mode: AutomationMode;
  appliesTo: string;
  keywords: string[];
  platform: "Instagram" | "Facebook";
}

const INITIAL_SUGGESTIONS: SuggestedPlainRule[] = [
  {
    id: "sug-1",
    text: "Never give clinical, medical, or dosage advice — answer logistics only and escalate anything clinical to a human.",
    modeLabel: "Held back",
    mode: "off",
    appliesTo: "replying to customers",
    keywords: ["dosage", "medicine", "diagnosis"],
    platform: "Instagram",
  },
  {
    id: "sug-2",
    text: "Reach out to customers whose last visit was six months or more ago with a friendly check-up reminder. Check with me first, and never about anything clinical.",
    modeLabel: "Held back",
    mode: "off",
    appliesTo: "replying to customers",
    keywords: ["checkup", "six months", "reminder"],
    platform: "Facebook",
  },
  {
    id: "sug-3",
    text: "A day or two after an order is delivered or a job is finished, ask the customer for a review — just once, warmly.",
    modeLabel: "Acts on its own",
    mode: "controlled_auto",
    appliesTo: "requesting reviews",
    keywords: ["review", "feedback", "thanks"],
    platform: "Facebook",
  },
  {
    id: "sug-4",
    text: "Re-engage customers who have gone dormant 30+ days with a warm, low-pressure note. Check with me first, and never offer a discount I haven't set.",
    modeLabel: "Held back",
    mode: "off",
    appliesTo: "replying to customers",
    keywords: ["dormant", "follow up", "re-engage"],
    platform: "Instagram",
  },
  {
    id: "sug-5",
    text: "Archive a lead that's gone genuinely cold — I followed up and there's been no reply and no movement for a couple of weeks. Never archive one that's confirmed, paid, booked, or still replying.",
    modeLabel: "Acts on its own",
    mode: "controlled_auto",
    appliesTo: "closing cold leads",
    keywords: ["cold", "archive", "no reply"],
    platform: "Facebook",
  },
  {
    id: "sug-6",
    text: "Confirm every booking and send a reminder before the visit to cut no-shows.",
    modeLabel: "Acts on its own",
    mode: "controlled_auto",
    appliesTo: "appointment reminders",
    keywords: ["book", "confirm", "appointment"],
    platform: "Facebook",
  },
  {
    id: "sug-7",
    text: "When a slot is cancelled, offer it to the waitlist in order until someone takes it.",
    modeLabel: "Acts on its own",
    mode: "controlled_auto",
    appliesTo: "offering open slots",
    keywords: ["cancelled", "waitlist", "slot"],
    platform: "Instagram",
  },
  {
    id: "sug-8",
    text: "If someone asked about an appointment a few days ago and didn't book, send one gentle note that we can still fit them in. Skip it if they've booked or replied.",
    modeLabel: "Acts on its own",
    mode: "controlled_auto",
    appliesTo: "replying to customers",
    keywords: ["follow up", "enquiry", "fit them in"],
    platform: "Instagram",
  },
];

const EXTRA_BUSINESS_DRAFTS: SuggestedPlainRule[] = [
  {
    id: "draft-ig-price",
    text: "When someone comments PRICE or DETAILS on an Instagram Reel, reply publicly and send the approved info in DM.",
    modeLabel: "Checks with you",
    mode: "approval_required",
    appliesTo: "Instagram comments",
    keywords: ["price", "details", "info"],
    platform: "Instagram",
  },
  {
    id: "draft-wa-hours",
    text: "Always answer clinic timings, parking, and location questions using only the details stored in Knowledge.",
    modeLabel: "Instructions",
    mode: "suggest_only",
    appliesTo: "every chat",
    keywords: ["timings", "hours", "location"],
    platform: "Facebook",
  },
];

type RuleGroupKey = "follow_ups" | "acts_on_own" | "checks_with_you" | "held_back" | "instructions";

interface RuleGroupMeta {
  key: RuleGroupKey;
  title: string;
  subtitle: string;
  dot: string;
  accentBorder: string;
}

const RULE_GROUPS: RuleGroupMeta[] = [
  {
    key: "acts_on_own",
    title: "Acts on its own",
    subtitle: "Goes ahead without asking you.",
    dot: "bg-[#2563eb]",
    accentBorder: "border-l-[#2563eb]",
  },
  {
    key: "follow_ups",
    title: "Follow-ups",
    subtitle: "Follows up with enquiries and reminders automatically.",
    dot: "bg-sky-500",
    accentBorder: "border-l-sky-500",
  },
  {
    key: "checks_with_you",
    title: "Checks with you",
    subtitle: "Drafts the reply and waits for your approval first.",
    dot: "bg-amber-500",
    accentBorder: "border-l-amber-500",
  },
  {
    key: "held_back",
    title: "Held back",
    subtitle: "Paused or escalated to a human before replying.",
    dot: "bg-slate-400",
    accentBorder: "border-l-slate-400",
  },
  {
    key: "instructions",
    title: "Instructions",
    subtitle: "Draft-only guidance your assistant follows in every chat.",
    dot: "bg-indigo-500",
    accentBorder: "border-l-indigo-500",
  },
];

function classifyRule(rule: AutomationRule): RuleGroupKey {
  if (!rule.active || rule.mode === "off") return "held_back";
  const lower = rule.name.toLowerCase();
  if (lower.includes("follow") || lower.includes("remind") || lower.includes("waitlist")) {
    return "follow_ups";
  }
  if (rule.mode === "controlled_auto") return "acts_on_own";
  if (rule.mode === "approval_required") return "checks_with_you";
  return "instructions";
}

function getAppliesTo(rule: AutomationRule): string {
  const lower = rule.name.toLowerCase();
  if (lower.includes("slot") || lower.includes("book") || lower.includes("appointment")) {
    return "Applies to booking appointments";
  }
  if (lower.includes("review")) return "Applies to requesting reviews";
  if (lower.includes("archive") || lower.includes("cold")) return "Applies to closing cold leads";
  if (lower.includes("comment")) return "Applies to Instagram comments";
  return `Applies to ${rule.platform === "Instagram" ? "Instagram DMs & comments" : "WhatsApp & Facebook chats"}`;
}

export function AutomationsView({
  rules,
  onToggleRule,
  onUpdateMode,
  onAddRule,
}: AutomationsViewProps) {
  const [subTab, setSubTab] = useState<"plain" | "builder" | "tester">("plain");
  const [suggestions, setSuggestions] = useState<SuggestedPlainRule[]>(INITIAL_SUGGESTIONS);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  // Visual Workflow Builder state
  const [wfName, setWfName] = useState("Instagram Comment → DM");
  const [wfPlatform, setWfPlatform] = useState<"Instagram" | "Facebook">("Instagram");
  const [wfMatchType, setWfMatchType] = useState<KeywordMatchType>("contains");
  const [wfKeywords, setWfKeywords] = useState("price, checkup, details");
  const [wfMode, setWfMode] = useState<AutomationMode>("approval_required");
  const [wfPublicReply, setWfPublicReply] = useState("Sent details to your DM. Check your inbox.");
  const [wfPrivateReply, setWfPrivateReply] = useState(
    "Hi, share your preferred day and we will confirm available slots."
  );
  const [wfCreateLead, setWfCreateLead] = useState(true);
  const [wfCooldown, setWfCooldown] = useState(60);
  const [wfSavedMsg, setWfSavedMsg] = useState<string | null>(null);

  const groupedRules = RULE_GROUPS.reduce<Record<RuleGroupKey, AutomationRule[]>>(
    (acc, group) => {
      acc[group.key] = [];
      return acc;
    },
    {
      follow_ups: [],
      acts_on_own: [],
      checks_with_you: [],
      held_back: [],
      instructions: [],
    }
  );
  for (const rule of rules) {
    groupedRules[classifyRule(rule)].push(rule);
  }

  const counts = {
    followUps: groupedRules.follow_ups.length,
    auto: groupedRules.acts_on_own.length,
    checks: groupedRules.checks_with_you.length,
    heldBack: groupedRules.held_back.length,
    instructions: groupedRules.instructions.length,
  };

  function handleAdoptSuggestion(sug: SuggestedPlainRule) {
    const rule: AutomationRule = {
      id: `rule-${Date.now()}-${sug.id}`,
      name: sug.text,
      active: sug.mode !== "off",
      platform: sug.platform,
      mode: sug.mode,
      matchType: "contains",
      keywords: sug.keywords,
      excludeTerms: ["spam"],
      publicReplyTemplate: "",
      privateReplyTemplate: "",
      cooldownMinutes: 60,
      dailyCap: 50,
      createLead: true,
    };
    onAddRule(rule);
    setSuggestions((prev) => prev.filter((item) => item.id !== sug.id));
    setBannerMessage("Added rule to your active list.");
  }

  function handleDraftFromBusiness() {
    setSuggestions((prev) => {
      const existingIds = new Set(prev.map((item) => item.id));
      const additions = [...EXTRA_BUSINESS_DRAFTS, ...INITIAL_SUGGESTIONS].filter(
        (item) => !existingIds.has(item.id)
      );
      if (additions.length === 0) {
        setBannerMessage("All starter business rule drafts are already in Suggested for you.");
        return prev;
      }
      setBannerMessage(
        `Added ${additions.length} starter rule draft${additions.length === 1 ? "" : "s"} to Suggested for you.`
      );
      return [...additions, ...prev];
    });
    setSubTab("plain");
  }

  function handleSaveWorkflow() {
    const cleanName = wfName.trim();
    const keywords = wfKeywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    if (!cleanName || keywords.length === 0) {
      setWfSavedMsg("Add a rule name and at least one trigger keyword.");
      return;
    }

    const rule: AutomationRule = {
      id: `rule-${Date.now()}`,
      name: cleanName,
      active: wfMode !== "off",
      platform: wfPlatform,
      mode: wfMode,
      matchType: wfMatchType,
      keywords,
      excludeTerms: ["spam"],
      publicReplyTemplate: wfPublicReply.trim(),
      privateReplyTemplate: wfPrivateReply.trim(),
      cooldownMinutes: wfCooldown,
      dailyCap: 50,
      createLead: wfCreateLead,
    };
    onAddRule(rule);
    setWfSavedMsg(`Saved "${cleanName}" and added it to Your rules.`);
  }

  return (
    <div className="space-y-6">
      {/* Header matching Reznt "Your rules" layout */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
            Your rules
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            The rules your agent works by, in plain words, checked live at every decision.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDraftFromBusiness}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-black/[0.1] bg-white px-3.5 text-[12.5px] font-medium text-slate-800 transition-colors hover:bg-slate-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-slate-600" strokeWidth={1.75} />
            <span>Draft rules from my business</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("builder")}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Add a rule</span>
          </button>
        </div>
      </div>

      {/* Subtle view switcher (keeps header clean while keeping Builder & Simulator accessible) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.07]">
        <div className="flex items-center gap-5">
          {[
            { id: "plain" as const, label: "Your rules" },
            { id: "builder" as const, label: "Workflow builder" },
            { id: "tester" as const, label: "Simulator" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`-mb-px border-b-2 pb-2.5 text-[13px] font-medium transition-colors ${
                subTab === tab.id
                  ? "border-[#2563eb] text-[var(--text-primary)]"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {bannerMessage && (
          <div className="mb-2 flex items-center gap-2 rounded-lg bg-blue-50 px-2.5 py-1 text-[12px] font-medium text-blue-800">
            <span>{bannerMessage}</span>
            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => setBannerMessage(null)}
              className="text-blue-600 hover:text-blue-900"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {subTab === "plain" && (
        <>
          {/* 5-Column Counter Strip */}
          <div className="grid grid-cols-2 divide-y divide-black/[0.06] overflow-hidden rounded-xl border border-black/[0.08] bg-white sm:grid-cols-5 sm:divide-x sm:divide-y-0">
            {[
              { label: "Follow-ups", value: counts.followUps },
              { label: "Acts on its own", value: counts.auto },
              { label: "Checks with you", value: counts.checks },
              { label: "Held back", value: counts.heldBack },
              { label: "Instructions", value: counts.instructions },
            ].map((stat) => (
              <div key={stat.label} className="px-4 py-4">
                <div className="text-[12px] font-normal text-[var(--text-muted)]">{stat.label}</div>
                <div className="mt-1.5 text-[22px] font-semibold leading-none text-[var(--text-primary)] tabular-nums">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          {/* Grouped Active Rules */}
          <div className="space-y-6">
            {RULE_GROUPS.filter((g) => groupedRules[g.key].length > 0).map((group) => (
              <section key={group.key} className="space-y-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className={`inline-block h-2 w-2 rounded-full ${group.dot}`} />
                  <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                    {group.title}
                  </h3>
                  <span className="text-[12.5px] text-[var(--text-muted)]">{group.subtitle}</span>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {groupedRules[group.key].map((rule) => {
                    const isEditing = editingRuleId === rule.id;
                    return (
                      <div
                        key={rule.id}
                        className={`flex flex-col justify-between rounded-xl border border-l-[3px] border-black/[0.08] bg-white p-4 transition-colors ${group.accentBorder}`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-[13.5px] font-medium leading-snug text-[var(--text-primary)]">
                              {rule.name}
                            </p>
                            <PlatformIcon platform={rule.platform} className="mt-0.5 h-4 w-4 shrink-0" />
                          </div>
                          <p className="mt-3 text-[11.5px] text-[var(--text-muted)]">
                            {getAppliesTo(rule)}
                          </p>
                          {isEditing && (
                            <div className="mt-3 space-y-2 rounded-lg border border-black/[0.07] bg-slate-50 p-2.5">
                              <label
                                htmlFor={`mode-${rule.id}`}
                                className="block text-[11px] font-medium text-[var(--text-secondary)]"
                              >
                                Decision mode
                              </label>
                              <select
                                id={`mode-${rule.id}`}
                                value={rule.mode}
                                onChange={(e) =>
                                  onUpdateMode(rule.id, e.target.value as AutomationMode)
                                }
                                className="h-8 w-full rounded-lg border border-black/[0.1] bg-white px-2 text-[12px] font-medium text-slate-800 outline-none focus:border-[#2563eb]"
                              >
                                <option value="controlled_auto">Acts on its own</option>
                                <option value="approval_required">Checks with you</option>
                                <option value="suggest_only">Instructions (draft only)</option>
                                <option value="off">Held back</option>
                              </select>
                            </div>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-black/[0.06] pt-3">
                          <span className="text-[11.5px] text-[var(--text-muted)] tabular-nums">
                            {rule.active ? "Not used yet" : "Paused"}
                          </span>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              aria-label={`Edit ${rule.name}`}
                              onClick={() =>
                                setEditingRuleId((prev) => (prev === rule.id ? null : rule.id))
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-slate-100 hover:text-[var(--text-primary)]"
                            >
                              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleRule(rule.id)}
                              className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:text-[#2563eb]"
                            >
                              {rule.active ? (
                                <Pause className="h-3 w-3" strokeWidth={2} />
                              ) : (
                                <Play className="h-3 w-3" strokeWidth={2} />
                              )}
                              <span>{rule.active ? "Pause" : "Resume"}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}

            {rules.length === 0 && (
              <div className="rounded-xl border border-dashed border-black/[0.14] bg-white px-6 py-10 text-center">
                <p className="text-[14px] font-medium text-[var(--text-primary)]">No active rules yet</p>
                <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
                  Add one from Suggested for you below or create a custom workflow.
                </p>
              </div>
            )}
          </div>

          {/* Suggested For You — Dashed 2-column grid matching screenshot */}
          {suggestions.length > 0 && (
            <section className="space-y-4 pt-2">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                    Suggested for you
                  </h3>
                  <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
                    Based on what you sell. Nothing changes until you add one.
                  </p>
                </div>
                <span className="font-mono text-[12px] text-[var(--text-muted)] tabular-nums">
                  {suggestions.length}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {suggestions.map((sug) => (
                  <div
                    key={sug.id}
                    className="flex flex-col justify-between rounded-xl border border-dashed border-black/[0.14] bg-white/75 p-4 transition-colors hover:bg-white"
                  >
                    <div>
                      <p className="text-[13.5px] leading-relaxed text-[var(--text-primary)]">
                        {sug.text}
                      </p>
                      <p className="mt-2 text-[11.5px] text-[var(--text-muted)]">
                        {sug.modeLabel} · Applies to {sug.appliesTo}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSuggestions((prev) => prev.filter((item) => item.id !== sug.id))
                        }
                        className="rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-slate-100 hover:text-[var(--text-primary)]"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdoptSuggestion(sug)}
                        className="rounded-lg border border-black/[0.1] bg-white px-3 py-1.5 text-[12px] font-medium text-slate-800 transition-colors hover:border-[#2563eb]/40 hover:text-[#2563eb]"
                      >
                        Add rule
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Visual Workflow Builder Tab */}
      {subTab === "builder" && (
        <div className="rounded-xl border border-black/[0.08] bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <input
              id="wf-name"
              name="workflowName"
              value={wfName}
              onChange={(e) => setWfName(e.target.value)}
              aria-label="Workflow name"
              className="h-10 w-full max-w-sm rounded-lg border border-black/[0.1] bg-white px-3 text-[14px] font-medium text-slate-900 outline-none focus:border-[#2563eb]"
            />
            <button
              type="button"
              onClick={handleSaveWorkflow}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#2563eb] px-5 text-[13px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
            >
              <Plus className="h-4 w-4" />
              <span>Save workflow</span>
            </button>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr]">
            <div className="rounded-xl border border-black/[0.08] bg-slate-50/70 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-primary)]">
                <MessageSquare className="h-3.5 w-3.5 text-[#2563eb]" strokeWidth={1.75} />
                1. When
              </div>
              <div className="space-y-2">
                <select
                  id="wf-platform"
                  name="wfPlatform"
                  aria-label="Trigger platform"
                  value={wfPlatform}
                  onChange={(e) => setWfPlatform(e.target.value as "Instagram" | "Facebook")}
                  className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12.5px] text-slate-900 outline-none focus:border-[#2563eb]"
                >
                  <option value="Instagram">Instagram comment or DM</option>
                  <option value="Facebook">Facebook / WhatsApp enquiry</option>
                </select>
                <select
                  id="wf-match"
                  name="wfMatch"
                  aria-label="Match type"
                  value={wfMatchType}
                  onChange={(e) => setWfMatchType(e.target.value as KeywordMatchType)}
                  className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12.5px] text-slate-900 outline-none focus:border-[#2563eb]"
                >
                  <option value="contains">Contains any keyword</option>
                  <option value="exact">Exact match</option>
                  <option value="all_keywords">Matches all keywords</option>
                </select>
              </div>
            </div>

            <div className="hidden items-center justify-center text-[var(--text-muted)] lg:flex">
              <ArrowRight className="h-4 w-4" />
            </div>

            <div className="rounded-xl border border-black/[0.08] bg-slate-50/70 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-primary)]">
                <Sparkles className="h-3.5 w-3.5 text-[#2563eb]" strokeWidth={1.75} />
                2. If keyword matches
              </div>
              <textarea
                id="wf-keywords"
                name="wfKeywords"
                rows={2}
                value={wfKeywords}
                onChange={(e) => setWfKeywords(e.target.value)}
                placeholder="price, timings, slots"
                className="w-full rounded-lg border border-black/[0.1] bg-white p-2.5 text-[12.5px] text-slate-900 outline-none focus:border-[#2563eb]"
              />
              <div className="mt-2 flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
                <span>Cooldown</span>
                <select
                  id="wf-cooldown"
                  name="wfCooldown"
                  aria-label="Cooldown minutes"
                  value={wfCooldown}
                  onChange={(e) => setWfCooldown(Number(e.target.value))}
                  className="rounded-md border border-black/[0.1] bg-white px-2 py-0.5 font-mono text-[11px]"
                >
                  <option value={30}>30 min</option>
                  <option value={60}>60 min</option>
                  <option value={120}>2 hours</option>
                </select>
              </div>
            </div>

            <div className="hidden items-center justify-center text-[var(--text-muted)] lg:flex">
              <ArrowRight className="h-4 w-4" />
            </div>

            <div className="rounded-xl border border-black/[0.08] bg-slate-50/70 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-primary)]">
                <Send className="h-3.5 w-3.5 text-[#2563eb]" strokeWidth={1.75} />
                3. Then reply
              </div>
              <div className="space-y-2">
                <input
                  id="wf-public"
                  name="wfPublicReply"
                  value={wfPublicReply}
                  onChange={(e) => setWfPublicReply(e.target.value)}
                  placeholder="Public comment reply"
                  className="h-8 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12px] text-slate-900 outline-none focus:border-[#2563eb]"
                />
                <input
                  id="wf-private"
                  name="wfPrivateReply"
                  value={wfPrivateReply}
                  onChange={(e) => setWfPrivateReply(e.target.value)}
                  placeholder="Private DM reply"
                  className="h-8 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12px] text-slate-900 outline-none focus:border-[#2563eb]"
                />
                <label className="flex items-center gap-2 text-[11.5px] font-medium text-[var(--text-secondary)]">
                  <input
                    id="wf-lead"
                    name="wfCreateLead"
                    type="checkbox"
                    checked={wfCreateLead}
                    onChange={(e) => setWfCreateLead(e.target.checked)}
                    className="accent-[#2563eb]"
                  />
                  <span>Save enquiry as CRM Lead</span>
                </label>
              </div>
            </div>

            <div className="hidden items-center justify-center text-[var(--text-muted)] lg:flex">
              <ArrowRight className="h-4 w-4" />
            </div>

            <div className="rounded-xl border border-black/[0.08] bg-slate-50/70 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-primary)]">
                <UserCheck className="h-3.5 w-3.5 text-[#2563eb]" strokeWidth={1.75} />
                4. Safety mode
              </div>
              <select
                id="wf-mode"
                name="wfMode"
                aria-label="Automation safety mode"
                value={wfMode}
                onChange={(e) => setWfMode(e.target.value as AutomationMode)}
                className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12.5px] font-medium text-slate-900 outline-none focus:border-[#2563eb]"
              >
                <option value="approval_required">Checks with you</option>
                <option value="suggest_only">Instructions (draft only)</option>
                <option value="controlled_auto">Acts on its own</option>
                <option value="off">Held back</option>
              </select>
            </div>
          </div>

          {wfSavedMsg && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[12.5px] font-medium text-emerald-800">
              {wfSavedMsg}
            </div>
          )}
        </div>
      )}

      {/* Simulator Tab */}
      {subTab === "tester" && <SimulatorView rules={rules} embedded />}
    </div>
  );
}
