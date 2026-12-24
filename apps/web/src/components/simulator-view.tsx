"use client";

import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  MessageCircle,
  RotateCcw,
  Send,
  ShieldCheck,
  SkipForward,
} from "lucide-react";
import {
  evaluateAutomationRule,
  type AutomationEvalResult,
  type AutomationRule,
} from "@social/core";
import { PlatformIcon } from "@/components/platform-icon";
import { getFirebaseAuth } from "@/lib/firebase-client";

export type SimulatorChannel = "WhatsApp" | "Instagram" | "Facebook";

interface SimulatorMessage {
  id: string;
  role: "customer" | "agent";
  channel: SimulatorChannel;
  text: string;
  timestamp: string;
  matchedRule?: AutomationRule | null;
  evaluation?: AutomationEvalResult;
  checkedRulesCount?: number;
  aiProvider?: string;
}

interface SimulatorViewProps {
  rules: AutomationRule[];
  embedded?: boolean;
}

const SAMPLE_PROMPTS: Array<{ channel: SimulatorChannel; text: string }> = [
  { channel: "WhatsApp", text: "CHECKUP — do you have slots on Saturday?" },
  { channel: "Instagram", text: "Hi, what is the price and details?" },
  { channel: "WhatsApp", text: "I want a refund complaint" },
];

function nowLabel(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function ChannelGlyph({ channel, className = "h-3.5 w-3.5" }: { channel: SimulatorChannel; className?: string }) {
  if (channel === "WhatsApp") {
    return <MessageCircle className={`${className} text-emerald-600`} strokeWidth={1.9} />;
  }
  return <PlatformIcon platform={channel} className={className} />;
}

function decisionLabel(action: AutomationEvalResult["action"]): string {
  switch (action) {
    case "send_auto_reply":
      return "Acts on its own";
    case "draft_reply":
      return "Checks with you (draft)";
    case "escalate_human":
      return "Escalated to human";
    case "skip":
      return "Held back / skipped";
    default:
      return action;
  }
}

export function SimulatorView({ rules, embedded = false }: SimulatorViewProps) {
  const [channel, setChannel] = useState<SimulatorChannel>("WhatsApp");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<SimulatorMessage[]>([]);
  const [selectedReplyId, setSelectedReplyId] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);

  const selectedReply =
    messages.find((m) => m.id === selectedReplyId && m.role === "agent") ??
    [...messages].reverse().find((m) => m.role === "agent") ??
    null;

  async function runSimulation(rawText: string, targetChannel: SimulatorChannel) {
    const text = rawText.trim();
    if (!text) return;

    const ts = nowLabel();
    const customerMsg: SimulatorMessage = {
      id: `sim-c-${Date.now()}`,
      role: "customer",
      channel: targetChannel,
      text,
      timestamp: ts,
    };

    // Match rules for this channel (WhatsApp shares Facebook/general rules in our current model)
    const eligible = rules.filter((r) => {
      if (targetChannel === "Instagram") return r.platform === "Instagram";
      return r.platform === "Facebook";
    });
    const pool = eligible.length > 0 ? eligible : rules;

    let chosenRule: AutomationRule | null = null;
    let chosenEval: AutomationEvalResult | null = null;

    for (const rule of pool) {
      const result = evaluateAutomationRule({
        rule,
        commentText: text,
        canSendPrivateReply: true,
      });
      if (result.action === "escalate_human") {
        chosenRule = rule;
        chosenEval = result;
        break;
      }
      if (result.action !== "skip" && !chosenEval) {
        chosenRule = rule;
        chosenEval = result;
      }
    }

    if (!chosenEval && pool.length > 0) {
      chosenRule = pool[0];
      chosenEval = evaluateAutomationRule({
        rule: pool[0],
        commentText: text,
        canSendPrivateReply: true,
      });
    }

    const fallbackEval: AutomationEvalResult = chosenEval ?? {
      action: "skip",
      matchedKeywords: [],
      reason: "No rules are configured yet. Add a rule on the Your rules page to test replies.",
      sendPublicReply: false,
      sendPrivateReply: false,
      shouldCreateLead: false,
    };

    let replyText: string;
    let aiProvider = "local_template";

    if (fallbackEval.action === "escalate_human") {
      replyText =
        "I have flagged this for our team so a human can help you directly right away.";
    } else {
      // Call live Gemini 3.5 Flash Lite / OpenAI reply agent for any non-escalated customer message
      const user = getFirebaseAuth()?.currentUser;
      let liveReply: string | null = null;
      if (user) {
        setThinking(true);
        try {
          const token = await user.getIdToken();
          const res = await fetch("/api/ai/reply-preview", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ channel: targetChannel, customerMessage: text }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              usedLlm?: boolean;
              provider?: string;
              replyText?: string;
            };
            if (data.usedLlm && data.replyText) {
              liveReply = data.replyText;
              aiProvider = data.provider ?? "gemini-3.5-flash-lite";
            }
          }
        } catch {
          // Fall back cleanly to rule template
        } finally {
          setThinking(false);
        }
      } else {
        aiProvider = "sign_in_required_for_live_ai";
      }

      if (liveReply) {
        replyText = liveReply;
      } else if (fallbackEval.action === "skip") {
        replyText = user
          ? "AI key did not return a response and no keyword rule matched."
          : "Sign in to test live Gemini replies. (No English keyword rule matched in offline preview.)";
      } else if (chosenRule?.privateReplyTemplate?.trim()) {
        replyText = chosenRule.privateReplyTemplate.trim();
      } else if (chosenRule?.publicReplyTemplate?.trim()) {
        replyText = chosenRule.publicReplyTemplate.trim();
      } else {
        replyText = `Thanks for reaching out on ${targetChannel}. Our team has received your message and will follow up shortly.`;
      }
    }

    const agentMsg: SimulatorMessage = {
      id: `sim-a-${Date.now() + 1}`,
      role: "agent",
      channel: targetChannel,
      text: replyText,
      timestamp: ts,
      matchedRule: chosenRule,
      evaluation: fallbackEval,
      checkedRulesCount: pool.length,
      aiProvider,
    };

    setMessages((prev) => [...prev, customerMsg, agentMsg]);
    setSelectedReplyId(agentMsg.id);
    setInput("");
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    runSimulation(input, channel);
  }

  function handleClear() {
    setMessages([]);
    setSelectedReplyId(null);
  }

  return (
    <div className="space-y-4">
      {!embedded && (
        <div>
          <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
            Simulator
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Chat as a test customer to see how your agent replies.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Left Chat Card */}
        <div className="flex min-h-[calc(100vh-11rem)] flex-col overflow-hidden rounded-xl border border-black/[0.08] bg-white">
          {/* Top info strip */}
          <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] px-4 py-2.5">
            <span className="text-[12px] text-[var(--text-muted)]">
              Uses your real catalog and rules. Nothing is stored or sent.
            </span>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-slate-100 hover:text-[var(--text-primary)]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Conversation Canvas */}
          <div className="flex flex-1 flex-col bg-[#f8fafc]/80 p-5">
            {messages.length === 0 ? (
              <div className="my-auto flex flex-col items-center justify-center text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-[#2563eb]">
                  <FlaskConical className="h-4.5 w-4.5" strokeWidth={1.75} />
                </div>
                <h3 className="mt-3 text-[14.5px] font-semibold text-[var(--text-primary)]">
                  Try your agent
                </h3>
                <p className="mt-1 max-w-[260px] text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                  Type what a customer would send, and see what it replies and why.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                  {SAMPLE_PROMPTS.map((prompt) => (
                    <button
                      key={prompt.text}
                      type="button"
                      onClick={() => {
                        setChannel(prompt.channel);
                        runSimulation(prompt.text, prompt.channel);
                      }}
                      className="rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-slate-700 transition-colors hover:border-[#2563eb]/40 hover:text-[#2563eb]"
                    >
                      {prompt.text}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {messages.map((msg) => {
                  const isSelected = selectedReply?.id === msg.id;
                  if (msg.role === "customer") {
                    return (
                      <div key={msg.id} className="flex flex-col items-end">
                        <div className="max-w-[78%] rounded-xl rounded-br-sm bg-[#2563eb] px-3.5 py-2.5 text-[13px] leading-relaxed text-white">
                          {msg.text}
                        </div>
                        <span className="mt-1 text-[10.5px] text-[var(--text-muted)] tabular-nums">
                          {msg.channel} · {msg.timestamp}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className="flex flex-col items-start">
                      <button
                        type="button"
                        onClick={() => setSelectedReplyId(msg.id)}
                        className={`max-w-[82%] rounded-xl rounded-bl-sm border bg-white px-3.5 py-2.5 text-left text-[13px] leading-relaxed text-[var(--text-primary)] transition-colors ${
                          isSelected
                            ? "border-[#2563eb] ring-2 ring-[#2563eb]/15"
                            : "border-black/[0.08] hover:border-black/[0.16]"
                        }`}
                      >
                        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                          <ChannelGlyph channel={msg.channel} className="h-3 w-3" />
                          <span>Agent reply</span>
                          {msg.evaluation && (
                            <span className="text-[#2563eb]">
                              · {decisionLabel(msg.evaluation.action)}
                            </span>
                          )}
                        </div>
                        <span>{msg.text}</span>
                      </button>
                      <span className="mt-1 text-[10.5px] text-[var(--text-muted)]">
                        Tap reply to inspect why · {msg.timestamp}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-black/[0.06] bg-white px-3.5 py-3"
          >
            <select
              id="simulator-channel"
              name="simulatorChannel"
              aria-label="Test channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value as SimulatorChannel)}
              className="h-9 shrink-0 rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12.5px] font-medium text-slate-800 outline-none focus:border-[#2563eb]"
            >
              <option value="WhatsApp">WhatsApp</option>
              <option value="Instagram">Instagram</option>
              <option value="Facebook">Facebook</option>
            </select>
            <input
              id="simulator-input"
              name="simulatorInput"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type as a customer"
              className="h-9 min-w-0 flex-1 rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] text-slate-900 placeholder:text-[var(--text-muted)] outline-none focus:border-[#2563eb]"
            />
            <button
              type="submit"
              aria-label="Send test message"
              disabled={!input.trim() || thinking}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2563eb] text-white transition-colors hover:bg-[#1d4ed8] disabled:bg-[#2563eb]/45"
            >
              <Send className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </form>
        </div>

        {/* Right "Why it did this" Panel */}
        <aside className="rounded-xl border border-black/[0.08] bg-white p-4">
          <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Why it did this</h3>

          {!selectedReply || !selectedReply.evaluation ? (
            <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
              Send a message, then tap any reply to see what the agent decided and what it used.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {/* Decision status */}
              <div
                className={`rounded-lg border p-3 text-[12.5px] ${
                  selectedReply.evaluation.action === "escalate_human"
                    ? "border-red-200 bg-red-50/80 text-red-900"
                    : selectedReply.evaluation.action === "skip"
                      ? "border-black/[0.08] bg-slate-50 text-slate-700"
                      : "border-emerald-200 bg-emerald-50/80 text-emerald-900"
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  {selectedReply.evaluation.action === "escalate_human" ? (
                    <AlertTriangle className="h-4 w-4 text-red-600" />
                  ) : selectedReply.evaluation.action === "skip" ? (
                    <SkipForward className="h-4 w-4 text-slate-500" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  )}
                  <span>{decisionLabel(selectedReply.evaluation.action)}</span>
                </div>
                <p className="mt-1 text-[12px] leading-relaxed">
                  {selectedReply.evaluation.reason}
                </p>
              </div>

              {/* Metadata rows */}
              <dl className="space-y-3 border-t border-black/[0.06] pt-3 text-[12px]">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Channel</dt>
                  <dd className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                    <ChannelGlyph channel={selectedReply.channel} className="h-3.5 w-3.5" />
                    <span>{selectedReply.channel}</span>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Rules checked</dt>
                  <dd className="font-mono font-medium text-[var(--text-primary)] tabular-nums">
                    {selectedReply.checkedRulesCount ?? rules.length}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">AI model</dt>
                  <dd className="font-mono text-[11.5px] font-medium text-[var(--text-primary)]">
                    {selectedReply.aiProvider ?? "local_template"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Matched keywords</dt>
                  <dd className="font-medium text-[var(--text-primary)]">
                    {selectedReply.evaluation.matchedKeywords.length > 0
                      ? selectedReply.evaluation.matchedKeywords.join(", ")
                      : "None"}
                  </dd>
                </div>
              </dl>

              {/* Matched rule */}
              {selectedReply.matchedRule && (
                <div className="space-y-1.5 border-t border-black/[0.06] pt-3">
                  <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--text-muted)]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#2563eb]" strokeWidth={1.75} />
                    <span>Rule evaluated</span>
                  </div>
                  <p className="text-[12.5px] font-medium leading-snug text-[var(--text-primary)]">
                    {selectedReply.matchedRule.name}
                  </p>
                  <p className="text-[11.5px] text-[var(--text-muted)]">
                    Keywords: {selectedReply.matchedRule.keywords.join(", ")}
                  </p>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
