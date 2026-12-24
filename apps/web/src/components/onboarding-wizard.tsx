"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Globe,
  Inbox,
  Sparkles,
  Upload,
} from "lucide-react";
import { PlatformIcon } from "@/components/platform-icon";

interface OnboardingWizardProps {
  businessName: string;
  onFinishToInbox: () => void;
  onOpenKnowledge: () => void;
  onOpenAutomations: () => void;
}

const STEPS = [
  { num: 1, label: "Your business" },
  { num: 2, label: "Your channels" },
  { num: 3, label: "Your month" },
  { num: 4, label: "Ready" },
] as const;

export function OnboardingWizard({
  businessName,
  onFinishToInbox,
  onOpenKnowledge,
  onOpenAutomations,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [uploadedDocName, setUploadedDocName] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [testDriveDone, setTestDriveDone] = useState(false);

  async function handleConnectChannel(endpoint: string, label: string) {
    setStatusNote(null);
    try {
      const res = await fetch(endpoint);
      const data = (await res.json()) as {
        status?: string;
        authorizeUrl?: string;
        message?: string;
      };
      if (data.status === "ready" && data.authorizeUrl) {
        window.location.href = data.authorizeUrl;
        return;
      }
      setStatusNote(
        data.message ?? `${label} App credentials are not configured yet on the server.`
      );
    } catch {
      setStatusNote(`Could not check ${label} connection endpoint.`);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Header */}
      <div className="text-center">
        <div className="text-[11px] font-semibold tracking-wider text-[var(--accent-indigo)] uppercase">
          Welcome to Social by Aispace
        </div>
        <h2 className="mt-1 text-[26px] font-semibold tracking-tight text-[var(--text-primary)]">
          Let&apos;s set up {businessName}.
        </h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Four short steps. Each one can be done now or later, and nothing is lost if you stop halfway.
        </p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-4 gap-2">
        {STEPS.map((s) => {
          const active = s.num === step;
          const done = s.num < step;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                setStatusNote(null);
                setStep(s.num);
              }}
              className="text-left"
            >
              <div
                className={`mb-2 h-1.5 w-full rounded-full transition-colors ${
                  done || active ? "bg-[var(--accent-indigo)]" : "bg-black/[0.08]"
                }`}
              />
              <div className="flex items-center gap-1.5 text-[12px]">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10.5px] font-semibold ${
                    active
                      ? "border-[var(--accent-indigo)] text-[var(--accent-indigo)]"
                      : done
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                        : "border-black/[0.15] text-[var(--text-muted)]"
                  }`}
                >
                  {done ? "✓" : s.num}
                </span>
                <span
                  className={`truncate font-medium ${
                    active ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
                  }`}
                >
                  {s.label}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Step Card */}
      <div className="glass-card rounded-2xl p-6">
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-medium tracking-wide text-[var(--text-muted)] uppercase">
                Step 1 of 4
              </div>
              <h3 className="mt-0.5 text-[20px] font-semibold text-[var(--text-primary)]">
                Teach it your business
              </h3>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                Add your website or a price list / brochure. Your AI assistant builds replies strictly from what you share here.
              </p>
            </div>

            <div>
              <label
                htmlFor="ob-website"
                className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-primary)]"
              >
                <Globe className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
                Your website
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  id="ob-website"
                  name="website"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="yourbusiness.com"
                  className="h-10 min-w-[200px] flex-1 rounded-xl border border-black/[0.1] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
                />
                <button
                  type="button"
                  onClick={() =>
                    setStatusNote(
                      websiteUrl.trim()
                        ? `Saved "${websiteUrl.trim()}". Automated website catalog import activates once the live crawler/AI key is configured.`
                        : "Enter your website URL first, or drop a brochure below."
                    )
                  }
                  className="brand-gradient-btn h-10 rounded-xl px-4 text-[13px] font-medium text-white"
                >
                  Read my website
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[12.5px] font-medium text-[var(--text-primary)]">
                Or a document
              </div>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-black/[0.16] bg-white/55 px-4 py-7 text-center transition-colors hover:border-[var(--accent-indigo)]/45">
                <Upload className="h-5 w-5 text-[var(--accent-indigo)]" />
                <span className="mt-2 text-[13px] font-medium text-[var(--text-primary)]">
                  {uploadedDocName ?? "Drop a price list or brochure here"}
                </span>
                <span className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">
                  A spreadsheet becomes your catalog; a brochure or policy becomes AI knowledge.
                </span>
                <input
                  type="file"
                  accept=".pdf,.csv,.txt,.xlsx,.doc,.docx"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setUploadedDocName(file.name);
                      setStatusNote(`Attached "${file.name}" locally. Cloud parsing activates once R2 + OpenAI keys are set.`);
                    }
                  }}
                />
              </label>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium tracking-wide text-[var(--text-muted)] uppercase">
                  Step 2 of 4
                </div>
                <h3 className="mt-0.5 text-[20px] font-semibold text-[var(--text-primary)]">
                  Connect where your customers reach you
                </h3>
                <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                  One channel is enough to start. Every connection uses official Meta OAuth — no passwords collected.
                </p>
              </div>
              <span className="rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[11.5px] font-medium text-[var(--text-secondary)]">
                0 connected
              </span>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  name: "WhatsApp",
                  desc: "Answer customers on your WhatsApp Business number using official Cloud API.",
                  req: "You'll need your WhatsApp Business number.",
                  endpoint: "/api/meta/oauth/start?mode=facebook_login",
                  icon: (
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-xs font-bold text-white">
                      WA
                    </div>
                  ),
                },
                {
                  name: "Instagram",
                  desc: "Reply to DMs and comments on your posts and Reels.",
                  req: "You'll need an Instagram Professional (Business/Creator) account.",
                  endpoint: "/api/meta/oauth/start?mode=instagram_login",
                  icon: <PlatformIcon platform="Instagram" className="h-6 w-6" />,
                },
                {
                  name: "Facebook",
                  desc: "Handle Messenger chats and comments on your Facebook Page.",
                  req: "You'll need a Facebook Page you manage.",
                  endpoint: "/api/meta/oauth/start?mode=facebook_login",
                  icon: <PlatformIcon platform="Facebook" className="h-6 w-6" />,
                },
              ].map((ch) => (
                <div
                  key={ch.name}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.07] bg-white/85 p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/[0.06] bg-white">
                      {ch.icon}
                    </div>
                    <div>
                      <div className="text-[14px] font-semibold text-slate-900">{ch.name}</div>
                      <div className="text-[12.5px] text-slate-600">{ch.desc}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{ch.req}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleConnectChannel(ch.endpoint, ch.name)}
                    className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-[12.5px] font-medium text-[var(--accent-indigo)] hover:bg-indigo-100"
                  >
                    Connect
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-medium tracking-wide text-[var(--text-muted)] uppercase">
                Step 3 of 4
              </div>
              <h3 className="mt-0.5 text-[20px] font-semibold text-[var(--text-primary)]">
                See your own month
              </h3>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                What has been happening on your number, read for you: who is waiting, and what they asked about.
              </p>
            </div>
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-black/[0.12] bg-white/55 px-6 py-12 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-[var(--accent-indigo)]">
                <Inbox className="h-5 w-5" />
              </div>
              <div className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                Connect a channel to see your month
              </div>
              <p className="mt-1 max-w-md text-[12.5px] text-[var(--text-muted)]">
                Connecting WhatsApp or Instagram brings recent customer chats here so you can review who is waiting and what they asked for.
              </p>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-medium tracking-wide text-[var(--text-muted)] uppercase">
                Step 4 of 4
              </div>
              <h3 className="mt-0.5 text-[20px] font-semibold text-[var(--text-primary)]">
                Ready to switch on
              </h3>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                Items that must be completed before switching the AI assistant live for real customers.
              </p>
            </div>

            {/* Required blockers */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50/75 p-3.5">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <div>
                    <div className="text-[13px] font-medium text-red-950">
                      Which WhatsApp number should customers message?
                    </div>
                    <div className="text-[11.5px] text-red-800/80">
                      Unblocks: switching the assistant on & receiving WhatsApp webhooks.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-[12px] font-medium text-[var(--accent-indigo)] hover:underline"
                >
                  Open channels
                </button>
              </div>

              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3.5 ${
                  testDriveDone
                    ? "border-emerald-200 bg-emerald-50/75"
                    : "border-red-200 bg-red-50/75"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {testDriveDone ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  )}
                  <div>
                    <div className={`text-[13px] font-medium ${testDriveDone ? "text-emerald-950" : "text-red-950"}`}>
                      Run one test drive before a customer chats with the AI
                    </div>
                    <div className={`text-[11.5px] ${testDriveDone ? "text-emerald-800" : "text-red-800/80"}`}>
                      {testDriveDone ? "Test drive checked off!" : "Unblocks: confirming reply tone & safety escalations."}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTestDriveDone(true);
                    onOpenAutomations();
                  }}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent-indigo)] hover:underline"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Run test drive
                </button>
              </div>
            </div>

            {/* Worth doing checklist */}
            <div className="pt-2">
              <div className="mb-2 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                Worth doing
              </div>
              <div className="space-y-2">
                {[
                  { label: "Add services, timings, and policies", sub: "Unblocks: accurate grounded AI answers", action: "Open knowledge", onClick: onOpenKnowledge },
                  { label: "Set one plain-English safety rule (e.g., ask before discounts)", sub: "Unblocks: human-in-the-loop approvals", action: "Open rules", onClick: onOpenAutomations },
                  { label: "Submit a WhatsApp follow-up template", sub: "Required for messages after 24-hour customer-care window", action: "Open inbox", onClick: onFinishToInbox },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/[0.06] bg-white/80 px-3.5 py-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                      <div>
                        <div className="text-[13px] font-medium text-slate-900">{item.label}</div>
                        <div className="text-[11.5px] text-slate-500">{item.sub}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={item.onClick}
                      className="text-[12px] font-medium text-[var(--accent-indigo)] hover:underline"
                    >
                      {item.action}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {statusNote && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-[12px] text-amber-900">
            {statusNote}
          </div>
        )}

        {/* Footer Controls */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-4">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setStatusNote(null);
                setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-black/[0.08] bg-white px-3.5 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onFinishToInbox}
              className="text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              I&apos;ll do this later
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusNote(null);
                if (step < 4) setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
                else onFinishToInbox();
              }}
              className="brand-gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-medium text-white"
            >
              <span>{step === 4 ? "Open workspace" : "Continue"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
