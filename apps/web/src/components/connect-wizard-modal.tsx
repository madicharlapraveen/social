"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, ExternalLink, ShieldCheck, X } from "lucide-react";
import type { SupportedPlatformName } from "@social/core";
import { PlatformIcon } from "@/components/platform-icon";

interface WizardStep {
  platform: SupportedPlatformName;
  title: string;
  endpoint: string;
  permissions: string[];
  note: string;
}

const WIZARD_STEPS: WizardStep[] = [
  {
    platform: "Instagram",
    title: "Instagram Professional",
    endpoint: "/api/meta/oauth/start?mode=instagram_login",
    permissions: [
      "instagram_business_basic",
      "instagram_business_content_publish",
      "instagram_business_manage_comments",
      "instagram_business_manage_messages",
    ],
    note: "Business or Creator accounts only. Personal accounts cannot auto-publish.",
  },
  {
    platform: "Facebook",
    title: "Facebook Pages",
    endpoint: "/api/meta/oauth/start?mode=facebook_login",
    permissions: [
      "pages_show_list",
      "pages_manage_posts",
      "pages_read_engagement",
      "pages_messaging",
    ],
    note: "Connects eligible Facebook Pages (personal profiles are unsupported).",
  },
  {
    platform: "LinkedIn",
    title: "LinkedIn",
    endpoint: "/api/oauth/start?provider=linkedin",
    permissions: ["openid", "profile", "w_member_social"],
    note: "Company Page posting requires LinkedIn Community Management API approval.",
  },
  {
    platform: "YouTube",
    title: "YouTube (Google)",
    endpoint: "/api/oauth/start?provider=youtube",
    permissions: ["youtube.upload", "youtube.readonly"],
    note: "Supports video & Shorts uploads (no general DM inbox).",
  },
  {
    platform: "X",
    title: "X (formerly Twitter)",
    endpoint: "/api/oauth/start?provider=x",
    permissions: ["tweet.read", "tweet.write", "users.read", "offline.access"],
    note: "Uses OAuth 2.0 PKCE. Automated writes require a paid X Developer tier.",
  },
];

interface ConnectWizardModalProps {
  open: boolean;
  onClose: () => void;
}

export function ConnectWizardModal({ open, onClose }: ConnectWizardModalProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  if (!open) return null;

  const step = WIZARD_STEPS[stepIdx]!;
  const isLast = stepIdx === WIZARD_STEPS.length - 1;

  async function handleAuthorize() {
    setChecking(true);
    setStatusMessage(null);
    try {
      const res = await fetch(step.endpoint);
      const data = (await res.json()) as {
        status?: string;
        authorizeUrl?: string;
        message?: string;
      };
      if (data.status === "ready" && data.authorizeUrl) {
        window.location.href = data.authorizeUrl;
        return;
      }
      setStatusMessage(
        data.message ?? `${step.title} credentials are not configured yet in .env.local.`
      );
    } catch {
      setStatusMessage(`Could not reach ${step.endpoint}.`);
    } finally {
      setChecking(false);
    }
  }

  function handleNext() {
    setStatusMessage(null);
    if (isLast) {
      setStepIdx(0);
      onClose();
      return;
    }
    setStepIdx((i) => i + 1);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[3px]">
      <div className="glass-card w-full max-w-xl rounded-2xl p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--accent-indigo)]">
              <ShieldCheck className="h-4 w-4" />
              <span>Official OAuth wizard · Step {stepIdx + 1} of {WIZARD_STEPS.length}</span>
            </div>
            <h3 className="mt-1 text-[17px] font-semibold text-[var(--text-primary)]">
              Connect all social accounts
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-black/5"
            aria-label="Close wizard"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Stepper dots */}
        <div className="mt-4 flex items-center gap-2">
          {WIZARD_STEPS.map((s, idx) => (
            <button
              key={s.platform}
              type="button"
              onClick={() => {
                setStatusMessage(null);
                setStepIdx(idx);
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-[11px] font-medium transition-colors ${
                idx === stepIdx
                  ? "border-[var(--accent-indigo)] bg-indigo-50 text-[var(--accent-indigo)]"
                  : idx < stepIdx
                    ? "border-emerald-200 bg-emerald-50/70 text-emerald-700"
                    : "border-black/[0.06] bg-white/60 text-[var(--text-muted)]"
              }`}
            >
              <PlatformIcon platform={s.platform} className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{s.platform}</span>
            </button>
          ))}
        </div>

        {/* Current platform card */}
        <div className="mt-4 rounded-2xl border border-black/[0.07] bg-white/85 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-black/[0.06] bg-white shadow-sm">
              <PlatformIcon platform={step.platform} className="h-6 w-6" />
            </div>
            <div>
              <div className="text-[15px] font-semibold text-slate-900">{step.title}</div>
              <div className="text-[12px] text-slate-500">{step.note}</div>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1.5 text-[11.5px] font-medium text-slate-600">
              Permissions requested on official consent screen:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {step.permissions.map((perm) => (
                <code
                  key={perm}
                  className="rounded-md border border-black/[0.06] bg-slate-50 px-2 py-0.5 font-mono text-[10.5px] text-slate-700"
                >
                  {perm}
                </code>
              ))}
            </div>
          </div>

          {statusMessage && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-[12px] text-amber-900">
              {statusMessage}
            </div>
          )}
        </div>

        <p className="mt-3 text-[11.5px] text-[var(--text-muted)]">
          For security and platform policy compliance, each platform requires you to click <strong>Allow</strong> on its own official consent screen. We never ask for social media passwords.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-black/[0.08] bg-white px-4 py-2 text-[13px] font-medium text-[var(--text-secondary)]"
          >
            Close
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleAuthorize()}
              disabled={checking}
              className="brand-gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-medium text-white disabled:opacity-60"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{checking ? "Checking..." : `Authorize ${step.platform}`}</span>
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1 rounded-xl border border-black/[0.1] bg-white px-4 py-2 text-[13px] font-medium text-[var(--text-primary)] hover:bg-slate-50"
            >
              {isLast ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Done</span>
                </>
              ) : (
                <>
                  <span>Next</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
