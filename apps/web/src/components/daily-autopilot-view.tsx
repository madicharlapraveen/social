"use client";

import { useState } from "react";
import { CalendarClock, CheckCircle2, Edit3, ExternalLink, Lock, Palette, Pause, Play, RefreshCw, Sparkles } from "lucide-react";
import type { BrandKit } from "@/lib/brand-kit-types";

export interface MonthlySlot {
  id: string;
  day: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
  timeIst: string;
  format: "Poster" | "Reel" | "Carousel";
  reason: string;
}

const DEFAULT_INDUSTRY_SLOTS: Record<string, MonthlySlot[]> = {
  Healthcare: [
    { id: "slot-1", day: "Mon", timeIst: "09:30 AM", format: "Poster", reason: "Morning patient check-in peak (benchmark)" },
    { id: "slot-2", day: "Wed", timeIst: "12:30 PM", format: "Reel", reason: "Lunch-break discovery window (benchmark)" },
    { id: "slot-3", day: "Fri", timeIst: "06:30 PM", format: "Carousel", reason: "Weekend booking planning peak (benchmark)" },
  ],
  Restaurant: [
    { id: "slot-1", day: "Tue", timeIst: "11:45 AM", format: "Reel", reason: "Pre-lunch menu browsing peak (benchmark)" },
    { id: "slot-2", day: "Fri", timeIst: "05:30 PM", format: "Poster", reason: "Weekend dinner planning peak (benchmark)" },
    { id: "slot-3", day: "Sun", timeIst: "10:30 AM", format: "Carousel", reason: "Family brunch discovery (benchmark)" },
  ],
  Fitness: [
    { id: "slot-1", day: "Mon", timeIst: "06:45 AM", format: "Reel", reason: "Early workout motivation peak (benchmark)" },
    { id: "slot-2", day: "Thu", timeIst: "06:00 PM", format: "Poster", reason: "Evening gym window (benchmark)" },
    { id: "slot-3", day: "Sat", timeIst: "08:30 AM", format: "Carousel", reason: "Weekend fitness goal check (benchmark)" },
  ],
};

export interface DailyIdea {
  id: string;
  format: "Poster" | "Reel";
  headline: string;
  caption: string;
  reelHook: string;
  sourceLabel: string;
  sourceUrl?: string;
}

interface DailyAutopilotViewProps {
  brandName: string;
  industry: string;
  brandKit: BrandKit;
  onUpdateBrandKit: (next: BrandKit) => void;
  onOpenInPosterStudio: (headline: string, caption: string) => void;
  onQueueForApproval: (headline: string, caption: string) => void;
}

export function DailyAutopilotView({
  brandName,
  industry,
  brandKit,
  onUpdateBrandKit,
  onOpenInPosterStudio,
  onQueueForApproval,
}: DailyAutopilotViewProps) {
  const [ideas, setIdeas] = useState<DailyIdea[]>([
    {
      id: "initial-1",
      format: "Poster",
      headline: `Winter care checklist from ${brandName}`,
      caption: `Quick seasonal reminder from ${brandName}.${brandKit.approvedFacts[0] ? ` ${brandKit.approvedFacts[0].replace(/\.$/, "")}.` : ""} Comment or send a DM to check available timings.`,
      reelHook: `Stop skipping this 30-second winter check at ${brandName}.`,
      sourceLabel: "Curated India seasonal calendar (click Research today's ideas for API check)",
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [queuedIds, setQueuedIds] = useState<string[]>([]);

  // Monthly AI Best-Time Schedule (approve once -> auto-apply monthly, with pause & edit)
  const [slots, setSlots] = useState<MonthlySlot[]>(
    () => DEFAULT_INDUSTRY_SLOTS[industry] ?? DEFAULT_INDUSTRY_SLOTS.Healthcare!
  );
  const [scheduleStatus, setScheduleStatus] = useState<"awaiting_approval" | "active_monthly" | "paused">(
    "awaiting_approval"
  );
  const [approvedAt, setApprovedAt] = useState<string | null>(null);
  const [editingSchedule, setEditingSchedule] = useState(false);

  function handleApproveMonthly() {
    setScheduleStatus("active_monthly");
    setApprovedAt(new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }));
    setEditingSchedule(false);
  }

  function updateSlot(id: string, patch: Partial<MonthlySlot>) {
    setSlots((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  async function handleResearchIdeas() {
    setLoading(true);
    setNotice(null);
    try {
      const res = await fetch("/api/ai/daily-ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName,
          industry,
          language: "en",
          approvedFacts: brandKit.approvedFacts,
        }),
      });
      const data = (await res.json()) as { ideas?: DailyIdea[]; notice?: string; mode?: string };
      if (data.ideas && data.ideas.length > 0) setIdeas(data.ideas);
      if (data.notice) setNotice(data.notice);
      else if (data.mode === "live_web_search") setNotice("Loaded live trend suggestions with source links.");
    } catch {
      setNotice("Could not reach /api/ai/daily-ideas.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Control Banner */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4.5 w-4.5 text-[var(--accent-indigo)]" />
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Daily AI Auto-Pilot
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-medium text-emerald-700">
              <Lock className="h-3 w-3" />
              Approval safety lock ON
            </span>
          </div>
          <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
            Researches 1 daily idea, applies your Brand Kit logo & footer, and holds it in Approvals. Nothing auto-posts without human sign-off.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 rounded-xl border border-black/[0.08] bg-white px-3 py-2 text-[12px] font-medium text-slate-700">
            <input
              id="autopilot-enabled"
              name="dailyAutoPilot"
              type="checkbox"
              checked={brandKit.dailyAutoPilotEnabled}
              onChange={(e) =>
                onUpdateBrandKit({ ...brandKit, dailyAutoPilotEnabled: e.target.checked })
              }
              className="accent-[var(--accent-indigo)]"
            />
            <span>Daily {brandKit.dailySuggestionTimeIst} IST</span>
          </label>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleResearchIdeas()}
            className="brand-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-medium text-white disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{loading ? "Researching..." : "Research today's ideas"}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-[12px] text-amber-900">
          {notice}
        </div>
      )}

      {/* AI Best-Time Monthly Schedule (Approve Once -> Auto-Apply Every Month) */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CalendarClock className="h-4.5 w-4.5 text-[var(--accent-indigo)]" />
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                AI Best-Time Monthly Schedule
              </h3>
              <span
                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium ${
                  scheduleStatus === "active_monthly"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : scheduleStatus === "paused"
                      ? "border-amber-200 bg-amber-50 text-amber-800"
                      : "border-indigo-200 bg-indigo-50 text-[var(--accent-indigo)]"
                }`}
              >
                {scheduleStatus === "active_monthly"
                  ? `Active monthly · approved ${approvedAt ?? ""}`
                  : scheduleStatus === "paused"
                    ? "Paused by client"
                    : "Awaiting one-time approval"}
              </span>
            </div>
            <p className="mt-1 text-[12px] text-[var(--text-muted)]">
              Suggested from {industry} India IST audience benchmarks. Live account active-hour analysis activates automatically once Instagram/Facebook insights are connected.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {scheduleStatus === "awaiting_approval" && (
              <button
                type="button"
                onClick={handleApproveMonthly}
                className="brand-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-medium text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Approve & auto-apply monthly</span>
              </button>
            )}
            {scheduleStatus === "active_monthly" && (
              <button
                type="button"
                onClick={() => setScheduleStatus("paused")}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 text-[12.5px] font-medium text-amber-800 hover:bg-amber-100"
              >
                <Pause className="h-3.5 w-3.5" />
                <span>Pause schedule</span>
              </button>
            )}
            {scheduleStatus === "paused" && (
              <button
                type="button"
                onClick={() => setScheduleStatus("active_monthly")}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 text-[12.5px] font-medium text-emerald-700 hover:bg-emerald-100"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Resume monthly</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditingSchedule((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white px-3.5 text-[12.5px] font-medium text-slate-800 hover:bg-slate-50"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>{editingSchedule ? "Done editing" : "Edit schedule"}</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {slots.map((slot) => (
            <div key={slot.id} className="rounded-xl border border-black/[0.06] bg-white/85 p-3.5">
              {editingSchedule ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label={`Day for ${slot.id}`}
                      value={slot.day}
                      onChange={(e) => updateSlot(slot.id, { day: e.target.value as MonthlySlot["day"] })}
                      className="h-8 rounded-lg border border-black/[0.08] bg-white px-2 text-[12px] outline-none"
                    >
                      {(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                    <input
                      aria-label={`Time for ${slot.id}`}
                      value={slot.timeIst}
                      onChange={(e) => updateSlot(slot.id, { timeIst: e.target.value })}
                      className="h-8 rounded-lg border border-black/[0.08] bg-white px-2 font-mono text-[12px] outline-none"
                    />
                  </div>
                  <select
                    aria-label={`Format for ${slot.id}`}
                    value={slot.format}
                    onChange={(e) => updateSlot(slot.id, { format: e.target.value as MonthlySlot["format"] })}
                    className="h-8 w-full rounded-lg border border-black/[0.08] bg-white px-2 text-[12px] outline-none"
                  >
                    <option value="Poster">Poster</option>
                    <option value="Reel">Reel</option>
                    <option value="Carousel">Carousel</option>
                  </select>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[13px] font-semibold text-slate-900 tabular-nums">
                      {slot.day} · {slot.timeIst}
                    </span>
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10.5px] font-medium text-[var(--accent-indigo)]">
                      {slot.format}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11.5px] text-slate-500">{slot.reason}</p>
                </>
              )}
            </div>
          ))}
        </div>

        <p className="mt-3 text-[11.5px] text-[var(--text-muted)]">
          Once approved, this recurring schedule applies every month automatically without asking again. You can pause or edit any day, time, or format at any time.
        </p>
      </section>

      {/* Daily Suggestion Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {ideas.map((idea) => {
          const isQueued = queuedIds.includes(idea.id);
          return (
            <div key={idea.id} className="glass-card flex flex-col justify-between overflow-hidden rounded-2xl">
              {/* Branded mini poster preview with auto-stamped Logo & Footer */}
              <div>
                <div
                  className="relative flex aspect-[4/3] flex-col justify-between p-4 text-white"
                  style={{
                    background: `linear-gradient(135deg, ${brandKit.primaryColor} 0%, ${brandKit.secondaryColor} 100%)`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10.5px] font-semibold backdrop-blur-sm">
                      {idea.format}
                    </span>
                    {brandKit.autoStampLogo && brandKit.logoDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={brandKit.logoDataUrl}
                        alt="Logo"
                        className="h-7 w-7 rounded-lg bg-white/90 object-contain p-0.5"
                      />
                    ) : (
                      <span className="text-[10.5px] font-semibold opacity-90">{brandName}</span>
                    )}
                  </div>
                  <div className="my-auto py-2 text-center text-[15px] font-semibold leading-snug">
                    {idea.headline}
                  </div>
                  {brandKit.autoStampFooter && (
                    <div className="truncate rounded-lg bg-black/25 px-2.5 py-1 text-center text-[10px] backdrop-blur-sm">
                      {brandKit.footerText}
                    </div>
                  )}
                </div>

                <div className="p-4">
                  <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                    {idea.caption}
                  </p>
                  <div className="mt-2.5 rounded-lg bg-white/70 px-2.5 py-1.5 text-[11px] text-[var(--text-muted)]">
                    <strong>Reel hook:</strong> {idea.reelHook}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[10.5px] text-[var(--text-muted)]">
                    <span className="truncate">{idea.sourceLabel}</span>
                    {idea.sourceUrl && (
                      <a
                        href={idea.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 text-[var(--accent-indigo)] hover:underline"
                      >
                        Source <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex gap-2 border-t border-black/[0.06] p-3">
                <button
                  type="button"
                  onClick={() => onOpenInPosterStudio(idea.headline, idea.caption)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-black/[0.08] bg-white px-3 py-2 text-[12px] font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Palette className="h-3.5 w-3.5" />
                  <span>Edit poster</span>
                </button>
                <button
                  type="button"
                  disabled={isQueued}
                  onClick={() => {
                    onQueueForApproval(idea.headline, idea.caption);
                    setQueuedIds((prev) => [...prev, idea.id]);
                  }}
                  className="brand-gradient-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-medium text-white disabled:opacity-60"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{isQueued ? "In approvals" : "Send to approve"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
