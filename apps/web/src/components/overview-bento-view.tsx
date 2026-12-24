"use client";

import { useEffect, useState } from "react";
import { Check, MessageCircle, MoreVertical } from "lucide-react";
import type { AutomationRule } from "@social/core";
import { PlatformIcon } from "@/components/platform-icon";
import { getFirebaseAuth } from "@/lib/firebase-client";

interface OverviewBentoViewProps {
  orgName: string;
  rules: AutomationRule[];
  leadsCount: number;
  unreadCount: number;
  onOpenInbox?: () => void;
  onOpenCredits?: () => void;
  onOpenWhatsApp?: () => void;
  onOpenInstagram?: () => void;
}

interface LiveSummary {
  connectedChannels: number;
  conversations: number;
  leads: number;
  orders: number;
  paidOrders: number;
  revenueInr: number;
  activeRules: number;
}

const MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep"];
const STAT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"];
const MONTHLY_BARS = [38, 66, 36, 58, 92, 52];

export function OverviewBentoView({
  orgName,
  rules,
  leadsCount,
  unreadCount,
  onOpenInbox,
  onOpenCredits,
  onOpenWhatsApp,
  onOpenInstagram,
}: OverviewBentoViewProps) {
  const [live, setLive] = useState<LiveSummary | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const user = getFirebaseAuth()?.currentUser;
        if (!user) return;
        const token = await user.getIdToken();
        const res = await fetch("/api/analytics/summary", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as { metrics?: LiveSummary };
        if (data.metrics && active) setLive(data.metrics);
      } catch {
        // Keep clean workspace fallback when offline
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const activeRuleCount = rules.filter((r) => r.active).length;
  const totalLeads = live?.leads ?? leadsCount;
  const totalOrders = live?.orders ?? 0;
  const totalRevenue = live?.revenueInr ?? 0;
  const totalConversations = live?.conversations ?? unreadCount;

  const creditUsedPct = Math.min(100, Math.max(12, Math.round((totalConversations / 100) * 100)));
  const dailyCapPct = Math.min(100, Math.max(18, activeRuleCount * 18));

  const hatchedTrackStyle = {
    backgroundImage:
      "repeating-linear-gradient(-45deg, rgba(148,163,184,0.18), rgba(148,163,184,0.18) 4px, transparent 4px, transparent 8px)",
  };

  const activeTiles = Math.min(24, Math.max(6, activeRuleCount * 3 + totalOrders));

  // Donut circumference for r=44 is 2 * pi * 44 = 276.46
  const C = 276.46;
  const waPct = 42;
  const igPct = 35;
  const fbPct = 23;
  const waLen = (waPct / 100) * C - 4;
  const igLen = (igPct / 100) * C - 4;
  const fbLen = (fbPct / 100) * C - 4;
  const igOffset = -((waPct / 100) * C);
  const fbOffset = -(((waPct + igPct) / 100) * C);

  return (
    <div className="space-y-4">
      {/* Row 1: Limits (8 cols) + Reply Frequency (4 cols) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="glass-card rounded-2xl p-5 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[14px]">
              <span className="font-semibold text-slate-900">Limits</span>
              <span className="text-slate-300">|</span>
              <span className="text-[12.5px] text-slate-500">{orgName}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-medium text-slate-600">
              <button
                type="button"
                onClick={onOpenWhatsApp}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 shadow-xs transition-colors hover:bg-slate-50"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={onOpenInstagram}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 shadow-xs transition-colors hover:bg-slate-50"
              >
                <PlatformIcon platform="Instagram" className="h-3.5 w-3.5" />
                <span>Instagram</span>
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {/* Bar 1: AI Credits */}
            <div>
              <div
                className="relative h-9 w-full overflow-hidden rounded-xl bg-slate-100/80"
                style={hatchedTrackStyle}
              >
                <div
                  className="flex h-full items-center justify-end rounded-xl bg-[#f97316] px-2 transition-[width]"
                  style={{ width: `${creditUsedPct}%` }}
                >
                  <span className="rounded-md bg-white/25 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-white tabular-nums">
                    {creditUsedPct}%
                  </span>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between text-[12px]">
                <span className="text-slate-500">AI Credits available</span>
                <button
                  type="button"
                  onClick={onOpenCredits}
                  className="font-mono font-semibold text-slate-900 tabular-nums hover:text-[#2563eb]"
                >
                  100 / 100
                </button>
              </div>
            </div>

            {/* Bar 2: Active Rules Cap */}
            <div>
              <div
                className="relative h-9 w-full overflow-hidden rounded-xl bg-slate-100/80"
                style={hatchedTrackStyle}
              >
                <div
                  className="flex h-full items-center justify-end rounded-xl bg-[#2563eb] px-2 transition-[width]"
                  style={{ width: `${dailyCapPct}%` }}
                >
                  <span className="rounded-md bg-white/25 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-white tabular-nums">
                    {dailyCapPct}%
                  </span>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between text-[12px]">
                <span className="text-slate-500">Active automation rules</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {activeRuleCount} / {Math.max(5, rules.length)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Reply Frequency */}
        <div className="glass-card flex flex-col justify-between rounded-2xl p-5 xl:col-span-4">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-[14px] font-semibold text-slate-900">Reply Frequency</h3>
              <p className="text-[11.5px] text-slate-400">Monthly count of conversations</p>
            </div>
            <button
              type="button"
              onClick={onOpenInbox}
              aria-label="Open inbox"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </div>

          <div className="relative mt-3 h-20 w-full">
            <svg viewBox="0 0 280 76" className="h-full w-full overflow-visible">
              <line x1="0" y1="24" x2="280" y2="24" stroke="rgba(15,23,42,0.05)" strokeWidth="1" />
              <line x1="0" y1="52" x2="280" y2="52" stroke="rgba(15,23,42,0.05)" strokeWidth="1" />
              <path
                d="M 4 50 C 44 48, 72 32, 108 42 C 144 52, 174 26, 206 38 C 232 48, 256 38, 276 32"
                fill="none"
                stroke="#3b82f6"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <line
                x1="206"
                y1="38"
                x2="206"
                y2="74"
                stroke="#cbd5e1"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
              <circle cx="206" cy="38" r="5" fill="#ffffff" stroke="#2563eb" strokeWidth="2.5" />
            </svg>
            <span className="absolute right-[20%] top-0 rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-white shadow-sm tabular-nums">
              {totalConversations}
            </span>
          </div>
        </div>
      </div>

      {/* Row 2: Channel Sources (3 cols) + Monthly Activity (5 cols) + Active Automations & Channel Cards (4 cols) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Donut Card: Channel Sources */}
        <div className="glass-card flex flex-col justify-between rounded-2xl p-5 xl:col-span-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-slate-900">Channel Sources</h3>
            <MoreVertical className="h-4 w-4 text-slate-400" />
          </div>

          <div className="relative mx-auto my-4 flex h-40 w-40 items-center justify-center">
            <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
              <circle
                cx="60"
                cy="60"
                r="44"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="18"
                strokeDasharray={`${fbLen} ${C}`}
                strokeDashoffset={fbOffset}
              />
              <circle
                cx="60"
                cy="60"
                r="44"
                fill="none"
                stroke="#2563eb"
                strokeWidth="18"
                strokeDasharray={`${igLen} ${C}`}
                strokeDashoffset={igOffset}
              />
              <circle
                cx="60"
                cy="60"
                r="44"
                fill="none"
                stroke="#f97316"
                strokeWidth="18"
                strokeDasharray={`${waLen} ${C}`}
                strokeDashoffset={0}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[11px] text-slate-400">Leads</span>
              <span className="text-[24px] font-semibold leading-tight text-slate-900 tabular-nums">
                {totalLeads}
              </span>
            </div>
            <span className="absolute right-0 top-9 rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-white shadow-sm tabular-nums">
              {waPct}%
            </span>
          </div>

          <dl className="space-y-2 border-t border-black/[0.06] pt-3 text-[12px]">
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-slate-600">
                <span className="h-2 w-2 rounded-full bg-[#f97316]" />
                <span>WhatsApp enquiries</span>
              </dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums">{waPct}%</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-slate-600">
                <span className="h-2 w-2 rounded-full bg-[#2563eb]" />
                <span>Instagram Auto-DM</span>
              </dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums">{igPct}%</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-slate-600">
                <span className="h-2 w-2 rounded-full bg-slate-300" />
                <span>Facebook Page</span>
              </dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums">{fbPct}%</dd>
            </div>
          </dl>
        </div>

        {/* Bar + Overlay Line Card: Monthly Activity */}
        <div className="glass-card flex flex-col justify-between rounded-2xl p-5 xl:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-slate-900">Monthly Activity</h3>
            <MoreVertical className="h-4 w-4 text-slate-400" />
          </div>

          <div className="mt-4 flex gap-3">
            {/* Y-axis scale */}
            <div className="flex h-40 flex-col justify-between pb-1 font-mono text-[10px] text-slate-400 tabular-nums">
              <span>₹80K</span>
              <span>₹60K</span>
              <span>₹40K</span>
              <span>₹20K</span>
              <span>0</span>
            </div>

            {/* Bars + Overlay Trend Line */}
            <div className="relative flex-1">
              <div className="relative grid h-40 grid-cols-6 items-end gap-2.5 border-b border-black/[0.06] pb-1">
                {MONTHLY_BARS.map((h, idx) => {
                  const isPeak = idx === 4;
                  return (
                    <div
                      key={MONTHS[idx]}
                      className="relative flex h-full flex-col items-center justify-end"
                    >
                      {isPeak && (
                        <span className="z-10 mb-1.5 rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-white shadow-sm tabular-nums">
                          ₹{totalRevenue.toLocaleString("en-IN")}
                        </span>
                      )}
                      <div
                        className={`w-full rounded-t-xl transition-[height] ${
                          isPeak ? "bg-[#2563eb]" : "bg-[#bfdbfe]"
                        }`}
                        style={{ height: `${h}%` }}
                      />
                    </div>
                  );
                })}

                {/* Smooth Cyan Overlay Line */}
                <svg
                  viewBox="0 0 300 140"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <polyline
                    points="25,94 75,54 125,98 175,68 225,52 275,78"
                    fill="none"
                    stroke="#06b6d4"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  {[
                    [25, 94],
                    [75, 54],
                    [125, 98],
                    [175, 68],
                    [225, 52],
                    [275, 78],
                  ].map(([cx, cy], i) => (
                    <circle
                      key={i}
                      cx={cx}
                      cy={cy}
                      r="3.2"
                      fill="#ffffff"
                      stroke="#06b6d4"
                      strokeWidth="2"
                    />
                  ))}
                </svg>
              </div>

              <div className="mt-1.5 grid grid-cols-6 text-center text-[11px] text-slate-400">
                {MONTHS.map((m) => (
                  <span key={m}>{m}</span>
                ))}
              </div>
            </div>
          </div>

          <dl className="mt-4 divide-y divide-black/[0.05] text-[12px]">
            <div className="flex items-center justify-between py-2">
              <dt className="text-slate-500">Collected revenue</dt>
              <dd className="font-mono font-semibold text-emerald-600 tabular-nums">
                +₹{totalRevenue.toLocaleString("en-IN")}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-slate-500">Orders recorded</dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                {totalOrders}
              </dd>
            </div>
            <div className="flex items-center justify-between pt-2">
              <dt className="text-slate-500">Pending human review</dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                {unreadCount}
              </dd>
            </div>
          </dl>
        </div>

        {/* Right Stack: Active Automations Tile Grid + 2 Compact Channel Cards */}
        <div className="flex flex-col gap-4 xl:col-span-4">
          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-slate-900">Active automations</h3>
              <MoreVertical className="h-4 w-4 text-slate-400" />
            </div>

            <div className="mt-4 flex items-center justify-between gap-4">
              <div>
                <span className="inline-block rounded-full border border-black/[0.08] bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 shadow-2xs">
                  This month
                </span>
                <div className="mt-3 text-[28px] font-semibold leading-none text-slate-900 tabular-nums">
                  {activeRuleCount}
                </div>
                <div className="mt-1 text-[11.5px] leading-snug text-slate-400">
                  Live rules
                  <br />
                  running
                </div>
              </div>

              <div className="grid grid-cols-6 gap-1.5">
                {Array.from({ length: 24 }).map((_, idx) => {
                  const isChecked = idx < activeTiles && idx % 3 !== 2;
                  const isBlue = idx < activeTiles;
                  return (
                    <div
                      key={idx}
                      className={`flex h-5 w-5 items-center justify-center rounded-[5px] ${
                        isBlue
                          ? "bg-[#2563eb] text-white shadow-[0_2px_6px_rgba(37,99,235,0.3)]"
                          : "bg-slate-100"
                      }`}
                    >
                      {isChecked && <Check className="h-3 w-3" strokeWidth={2.5} />}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={onOpenWhatsApp}
              className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-[#2563eb]/35"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-6 w-9 items-center justify-center rounded-md bg-emerald-500 text-white shadow-xs">
                  <MessageCircle className="h-3.5 w-3.5" />
                </span>
                <span className="font-mono text-[10.5px] text-slate-400">Coexist</span>
              </div>
              <div className="mt-4 text-[11px] text-slate-400">WhatsApp</div>
              <div className="mt-0.5 text-[18px] font-semibold text-slate-900 tabular-nums">
                {unreadCount} open
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenInstagram}
              className="glass-card rounded-2xl p-4 text-left transition-colors hover:border-[#2563eb]/35"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-6 w-9 items-center justify-center rounded-md bg-slate-900 shadow-xs">
                  <PlatformIcon platform="Instagram" className="h-3.5 w-3.5" />
                </span>
                <span className="font-mono text-[10.5px] text-slate-400">Auto-DM</span>
              </div>
              <div className="mt-4 text-[11px] text-slate-400">Instagram</div>
              <div className="mt-0.5 text-[18px] font-semibold text-slate-900 tabular-nums">
                {totalLeads} leads
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Row 3: Dual-Line Statistics (6 cols) + Sankey Routing Card (6 cols) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="glass-card rounded-2xl p-5 xl:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-slate-900">Statistics</h3>
            <span className="rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[11.5px] font-medium text-slate-600 shadow-2xs">
              Monthly
            </span>
          </div>

          <div className="relative mt-5 h-40 w-full">
            {/* Dual floating tooltip pills at peak point */}
            <div className="pointer-events-none absolute left-[34%] top-0 z-10 flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-white shadow-sm tabular-nums">
                <span className="h-1.5 w-1.5 rounded-full bg-[#3b82f6]" />
                {totalConversations} chats
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-black/[0.08] bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-800 shadow-sm tabular-nums">
                <span className="h-1.5 w-1.5 rounded-full bg-[#f97316]" />
                {totalOrders} orders
              </span>
            </div>

            <svg viewBox="0 0 460 120" className="h-full w-full overflow-visible">
              <line x1="0" y1="36" x2="460" y2="36" stroke="rgba(15,23,42,0.05)" strokeWidth="1" />
              <line x1="0" y1="68" x2="460" y2="68" stroke="rgba(15,23,42,0.05)" strokeWidth="1" />
              <line x1="0" y1="100" x2="460" y2="100" stroke="rgba(15,23,42,0.05)" strokeWidth="1" />

              <path
                d="M 8 56 C 48 46, 78 64, 118 54 C 158 46, 188 64, 228 42 C 268 58, 318 68, 368 48 C 408 34, 434 46, 452 44"
                fill="none"
                stroke="#1e293b"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M 8 88 C 52 98, 86 80, 128 84 C 170 90, 198 76, 228 76 C 268 82, 318 92, 368 78 C 408 68, 434 80, 452 74"
                fill="none"
                stroke="#ea580c"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <line x1="228" y1="24" x2="228" y2="112" stroke="#cbd5e1" strokeDasharray="3 3" />
              <circle cx="228" cy="42" r="4.5" fill="#2563eb" stroke="#ffffff" strokeWidth="2" />
              <circle cx="228" cy="76" r="4.5" fill="#ea580c" stroke="#ffffff" strokeWidth="2" />
            </svg>
            <div className="mt-1 flex justify-between px-1 text-[10.5px] text-slate-400">
              {STAT_MONTHS.map((m) => (
                <span key={m}>{m}</span>
              ))}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-black/[0.06] pt-4">
            <div>
              <div className="text-[11.5px] text-slate-400">Total Conversations</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-[22px] font-semibold text-slate-900 tabular-nums">
                  {totalConversations}
                </span>
                <span className="text-[11.5px] font-medium text-emerald-600">Live</span>
              </div>
            </div>
            <div>
              <div className="text-[11.5px] text-slate-400">Total Orders</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-[22px] font-semibold text-slate-900 tabular-nums">
                  {totalOrders}
                </span>
                <span className="text-[11.5px] font-medium text-slate-500">Tracked</span>
              </div>
            </div>
          </div>
        </div>

        {/* Sankey-style Message Routing Card */}
        <div className="glass-card rounded-2xl p-5 xl:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-slate-900">Message Routing</h3>
            <span className="text-[11.5px] text-slate-400">WhatsApp & Instagram → AI / Human</span>
          </div>

          <div className="relative mt-4 h-56 w-full overflow-hidden rounded-xl bg-slate-50/75 p-4">
            <svg viewBox="0 0 500 185" className="h-full w-full">
              <defs>
                <linearGradient id="flowBlue" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity="0.52" />
                  <stop offset="100%" stopColor="#2563eb" stopOpacity="0.28" />
                </linearGradient>
                <linearGradient id="flowSlate" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.24" />
                </linearGradient>
                <pattern
                  id="diagHatch"
                  width="6"
                  height="6"
                  patternTransform="rotate(45 0 0)"
                  patternUnits="userSpaceOnUse"
                >
                  <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
                </pattern>
              </defs>

              <path
                d="M 44 16 C 170 16, 210 20, 344 20 L 344 86 C 210 86, 170 116, 44 116 Z"
                fill="url(#flowBlue)"
              />
              <path
                d="M 44 126 C 170 126, 210 104, 344 104 L 344 168 C 210 168, 170 172, 44 172 Z"
                fill="url(#flowSlate)"
              />

              {/* Left channel bars */}
              <rect x="8" y="14" width="36" height="104" rx="8" fill="#6366f1" />
              <text x="26" y="34" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="600">
                72%
              </text>
              <rect x="8" y="126" width="36" height="46" rx="8" fill="#0f172a" />
              <text x="26" y="152" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="600">
                28%
              </text>

              {/* Right destination bars */}
              <rect x="344" y="18" width="34" height="70" rx="8" fill="#3b82f6" />
              <rect x="344" y="18" width="34" height="70" rx="8" fill="url(#diagHatch)" />
              <text x="361" y="38" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="600">
                48%
              </text>

              <rect x="344" y="102" width="34" height="68" rx="8" fill="#2563eb" />
              <text x="361" y="122" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="600">
                52%
              </text>
            </svg>

            <div className="pointer-events-none absolute left-16 top-5 rounded-xl border border-black/[0.07] bg-white px-3 py-1.5 shadow-sm">
              <div className="text-[10.5px] text-slate-400">WhatsApp & IG</div>
              <div className="text-[13px] font-semibold text-slate-900 tabular-nums">
                {totalConversations} threads
              </div>
            </div>

            <div className="pointer-events-none absolute left-16 bottom-5 rounded-xl border border-black/[0.07] bg-white px-3 py-1.5 shadow-sm">
              <div className="text-[10.5px] text-slate-400">Leads captured</div>
              <div className="text-[13px] font-semibold text-slate-900 tabular-nums">
                {totalLeads} leads
              </div>
            </div>

            <div className="pointer-events-none absolute right-5 bottom-5 rounded-xl border border-black/[0.07] bg-white px-3 py-1.5 shadow-sm">
              <div className="text-[10.5px] text-slate-400">AI + Human Inbox</div>
              <div className="text-[13px] font-semibold text-slate-900 tabular-nums">
                {activeRuleCount} active rules
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
