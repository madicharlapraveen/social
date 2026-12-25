"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getFirebaseAuth } from "@/lib/firebase-client";
import {
  Activity,
  Check,
  CreditCard,
  FileText,
  Layers,
  LayoutGrid,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";

type CreditsTab = "overview" | "plans" | "activity" | "invoices";
type GatewayId = "razorpay" | "cashfree" | "phonepe";

interface CreditPack {
  credits: number;
  amountInr: number;
}

const CREDIT_PACKS: CreditPack[] = [
  { credits: 500, amountInr: 1000 },
  { credits: 1000, amountInr: 2000 },
  { credits: 5000, amountInr: 10000 },
];

const GATEWAYS: Array<{ id: GatewayId; label: string; note: string }> = [
  { id: "razorpay", label: "Razorpay", note: "Cards, UPI, Netbanking" },
  { id: "cashfree", label: "Cashfree", note: "UPI Autopay, Cards, Wallets" },
  { id: "phonepe", label: "PhonePe", note: "UPI & PhonePe Business" },
];

const PLAN_OPTIONS = [
  {
    id: "starter",
    name: "Starter",
    price: 999,
    credits: 600,
    detail: "Best for solo clinics, salons and local shops getting started.",
    features: ["600 AI credits / month", "1 WhatsApp + 1 Instagram", "Rules, Knowledge & Simulator"],
  },
  {
    id: "growth",
    name: "Growth",
    price: 2499,
    credits: 2000,
    detail: "Best for busy businesses handling daily DM and comment enquiries.",
    features: ["2,000 AI credits / month", "Up to 3 connected channels", "Catalog + Studio + Leads CRM"],
  },
  {
    id: "agency",
    name: "Agency",
    price: 6999,
    credits: 7000,
    detail: "For digital marketers managing multiple client workspaces.",
    features: ["7,000 AI credits / month", "Multi-client workspaces", "Role access & priority support"],
  },
];

const PRICE_PER_CREDIT = 2;

export function CreditsView() {
  const [activeTab, setActiveTab] = useState<CreditsTab>("overview");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCredits, setSelectedCredits] = useState<number>(1000);
  const [customInput, setCustomInput] = useState("");
  const [gateway, setGateway] = useState<GatewayId>("razorpay");
  const [notice, setNotice] = useState<string | null>(null);
  const [availableCredits, setAvailableCredits] = useState(100);
  const [trialCredits, setTrialCredits] = useState(100);
  const [usedLast30Days, setUsedLast30Days] = useState(0);
  const [activityList, setActivityList] = useState<
    Array<{ id: string; title: string; subtitle: string; delta: number }>
  >([{ id: "init", title: "Trial grant", subtitle: "Welcome credits", delta: 100 }]);

  const loadCredits = useCallback(async () => {
    try {
      const user = getFirebaseAuth()?.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch("/api/credits", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        credits?: { availableCredits: number; trialCredits: number; usedLast30Days: number };
        activity?: Array<{ id: string; title: string; subtitle: string; delta: number }>;
      };
      if (data.credits) {
        setAvailableCredits(data.credits.availableCredits);
        setTrialCredits(data.credits.trialCredits);
        setUsedLast30Days(data.credits.usedLast30Days);
      }
      if (data.activity && data.activity.length > 0) {
        setActivityList(data.activity);
      }
    } catch {
      // Keep default trial state when offline
    }
  }, []);

  useEffect(() => {
    void loadCredits();
  }, [loadCredits]);

  const effectiveCredits = useMemo(() => {
    const parsed = Number(customInput.replace(/[^\d]/g, ""));
    if (customInput.trim() && Number.isFinite(parsed) && parsed > 0) {
      return Math.min(50000, Math.max(100, parsed));
    }
    return selectedCredits;
  }, [customInput, selectedCredits]);

  const totalInr = effectiveCredits * PRICE_PER_CREDIT;
  const gatewayLabel = GATEWAYS.find((g) => g.id === gateway)?.label ?? "Razorpay";

  function handlePay() {
    setModalOpen(false);
    setNotice(
      `Ready to create a ₹${totalInr.toLocaleString("en-IN")} (${effectiveCredits.toLocaleString("en-IN")} credits) checkout via ${gatewayLabel}. Add ${gatewayLabel.toUpperCase()} API keys in apps/web/.env.local to process live payments.`
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
            Credits
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Your balance, your plan and your billing.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          <span>Add credits</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-6 border-b border-black/[0.08]">
        {[
          { id: "overview" as const, label: "Overview", icon: LayoutGrid },
          { id: "plans" as const, label: "Plans", icon: Layers },
          { id: "activity" as const, label: "Activity", icon: Activity },
          { id: "invoices" as const, label: "Invoices", icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 pb-3 text-[13px] font-medium transition-colors ${
                active
                  ? "border-[#2563eb] text-[var(--text-primary)]"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/85 px-4 py-2.5 text-[12.5px] font-medium text-blue-800">
          <span>{notice}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setNotice(null)}
            className="text-blue-600 hover:text-blue-900"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* OVERVIEW TAB */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* Dark Hero Balance Card */}
            <div className="flex flex-col justify-between rounded-2xl bg-[#071329] p-6 text-white">
              <div>
                <div className="text-[12.5px] text-slate-300">Available credits</div>
                <div className="mt-1 text-[44px] font-semibold leading-none tracking-tight tabular-nums">
                  {availableCredits.toLocaleString("en-IN")}
                </div>
                <p className="mt-2 text-[12.5px] text-slate-400">
                  Credits are used when your bot replies to a customer or sends a broadcast.
                </p>
                <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-white/[0.12]">
                  <div
                    className="h-full rounded-full bg-[#2563eb] transition-[width]"
                    style={{
                      width: `${Math.min(100, Math.round((availableCredits / Math.max(100, trialCredits)) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <div className="mt-6">
                <div className="flex items-center gap-1.5 text-[12px] text-slate-300">
                  <span className="h-2 w-2 rounded-full bg-[#2563eb]" />
                  <span>Trial credits</span>
                </div>
                <div className="mt-1 text-[18px] font-semibold tabular-nums">
                  {trialCredits.toLocaleString("en-IN")}
                </div>
                <p className="mt-0.5 text-[11.5px] text-slate-400">
                  Free trial credits. Pick a plan before your trial ends to keep your bot replying.
                </p>
              </div>
            </div>

            {/* Current Plan Card */}
            <div className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] text-[var(--text-muted)]">Current plan</span>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-[#2563eb]">
                    Free trial
                  </span>
                </div>
                <h3 className="mt-2 text-[22px] font-semibold text-[var(--text-primary)]">
                  Free trial
                </h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                  Pick a plan anytime to unlock monthly AI credits and keep your WhatsApp & Instagram assistant live.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("plans")}
                className="mt-6 inline-flex h-9 w-fit items-center rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
              >
                Choose a plan
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* Usage card */}
            <div className="rounded-2xl border border-black/[0.08] bg-white p-6">
              <div className="text-[12.5px] text-[var(--text-muted)]">Usage · last 30 days</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-[28px] font-semibold text-[var(--text-primary)] tabular-nums">
                  {usedLast30Days.toLocaleString("en-IN")}
                </span>
                <span className="text-[13px] text-[var(--text-muted)]">credits used</span>
              </div>
              <div className="mt-4 rounded-xl border border-black/[0.06] bg-slate-50/80 px-4 py-3 text-[12.5px] text-[var(--text-muted)]">
                No usage yet. Credits are spent when your bot sends replies.
              </div>
            </div>

            {/* How credits work */}
            <div className="rounded-2xl border border-black/[0.08] bg-white p-6">
              <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                How credits work
              </div>
              <dl className="mt-3 space-y-2.5 text-[12.5px]">
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--text-secondary)]">AI reply to a text</dt>
                  <dd className="font-semibold text-[var(--text-primary)] tabular-nums">1 credit</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--text-secondary)]">AI reply to a photo</dt>
                  <dd className="font-semibold text-[var(--text-primary)] tabular-nums">5 credits</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--text-secondary)]">AI reply to a voice note</dt>
                  <dd className="font-semibold text-[var(--text-primary)] tabular-nums">10 credits</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--text-secondary)]">WhatsApp marketing broadcast</dt>
                  <dd className="font-semibold text-[var(--text-primary)] tabular-nums">2 credits / msg</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[var(--text-secondary)]">A reply you type yourself</dt>
                  <dd className="font-semibold text-[var(--text-primary)]">Free</dd>
                </div>
              </dl>
              <p className="mt-4 border-t border-black/[0.06] pt-3 text-[11.5px] text-[var(--text-muted)]">
                A send that fails gives its credit back.
              </p>
            </div>
          </div>

          {/* Recent activity */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                Recent activity
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab("activity")}
                className="text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                View all
              </button>
            </div>
            <div className="divide-y divide-black/[0.05] rounded-2xl border border-black/[0.08] bg-white px-5">
              {activityList.slice(0, 6).map((act) => (
                <div key={act.id} className="flex items-center justify-between gap-3 py-3.5">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full ${
                        act.delta >= 0
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-blue-50 text-[#2563eb]"
                      }`}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <div className="text-[13px] font-medium text-[var(--text-primary)]">
                        {act.title}
                      </div>
                      <div className="text-[11.5px] capitalize text-[var(--text-muted)]">
                        {act.subtitle}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[13px] font-semibold tabular-nums ${
                      act.delta >= 0 ? "text-emerald-600" : "text-slate-700"
                    }`}
                  >
                    {act.delta >= 0 ? `+${act.delta}` : act.delta}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PLANS TAB */}
      {activeTab === "plans" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {PLAN_OPTIONS.map((plan) => (
            <div
              key={plan.id}
              className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-6"
            >
              <div>
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">{plan.name}</h3>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-[28px] font-semibold text-[var(--text-primary)] tabular-nums">
                    ₹{plan.price.toLocaleString("en-IN")}
                  </span>
                  <span className="text-[12.5px] text-[var(--text-muted)]">/ month</span>
                </div>
                <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                  {plan.detail}
                </p>
                <ul className="mt-4 space-y-2 border-t border-black/[0.06] pt-4 text-[12.5px] text-[var(--text-secondary)]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#2563eb]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCredits(plan.credits);
                  setCustomInput("");
                  setModalOpen(true);
                }}
                className="mt-6 h-9 w-full rounded-lg border border-black/[0.1] bg-white text-[12.5px] font-medium text-slate-800 transition-colors hover:border-[#2563eb]/40 hover:text-[#2563eb]"
              >
                Select {plan.name}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ACTIVITY TAB */}
      {activeTab === "activity" && (
        <div className="rounded-2xl border border-black/[0.08] bg-white p-6 text-[13px] text-[var(--text-secondary)]">
          Every credit deduction and top-up will appear here once live WhatsApp & Instagram webhooks are connected.
        </div>
      )}

      {/* INVOICES TAB */}
      {activeTab === "invoices" && (
        <div className="rounded-2xl border border-black/[0.08] bg-white p-6 text-[13px] text-[var(--text-secondary)]">
          GST invoices generated from Razorpay, Cashfree or PhonePe payments will appear here.
        </div>
      )}

      {/* ADD CREDITS MODAL */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-credits-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md rounded-2xl border border-black/[0.08] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="add-credits-title"
                  className="text-[17px] font-semibold text-[var(--text-primary)]"
                >
                  Add credits
                </h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                  ₹{PRICE_PER_CREDIT} per credit, GST included. They never expire, and are used after your plan credits run out.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-[var(--text-muted)] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 3 Preset Packs */}
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {CREDIT_PACKS.map((pack) => {
                const active = !customInput.trim() && selectedCredits === pack.credits;
                return (
                  <button
                    key={pack.credits}
                    type="button"
                    onClick={() => {
                      setSelectedCredits(pack.credits);
                      setCustomInput("");
                    }}
                    className={`rounded-xl border px-3 py-3 text-left transition-colors ${
                      active
                        ? "border-[#2563eb] bg-blue-50/50 ring-1 ring-[#2563eb]"
                        : "border-black/[0.1] bg-white hover:border-black/[0.2]"
                    }`}
                  >
                    <div className="text-[15px] font-semibold text-[var(--text-primary)] tabular-nums">
                      {pack.credits.toLocaleString("en-IN")}
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-[var(--text-muted)] tabular-nums">
                      ₹{pack.amountInr.toLocaleString("en-IN")}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Custom amount */}
            <div className="mt-4">
              <label
                htmlFor="custom-credits-input"
                className="mb-1.5 block text-[12px] font-medium text-[var(--text-primary)]"
              >
                Or enter an amount
              </label>
              <input
                id="custom-credits-input"
                type="number"
                min={100}
                max={50000}
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="100 to 50,000 credits"
                className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] text-slate-900 placeholder:text-[var(--text-muted)] outline-none focus:border-[#2563eb]"
              />
            </div>

            {/* Payment gateway selector: Razorpay, Cashfree, PhonePe */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-primary)]">
                <CreditCard className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                <span>Payment gateway</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {GATEWAYS.map((gw) => (
                  <button
                    key={gw.id}
                    type="button"
                    onClick={() => setGateway(gw.id)}
                    className={`rounded-lg border px-2.5 py-2 text-center text-[12px] font-medium transition-colors ${
                      gateway === gw.id
                        ? "border-[#2563eb] bg-blue-50 text-[#2563eb]"
                        : "border-black/[0.1] bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {gw.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Summary */}
            <dl className="mt-4 space-y-2 rounded-xl bg-slate-50 px-4 py-3 text-[12.5px]">
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">Credits</dt>
                <dd className="font-semibold text-[var(--text-primary)] tabular-nums">
                  {effectiveCredits.toLocaleString("en-IN")}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">Price per credit</dt>
                <dd className="font-medium text-[var(--text-primary)] tabular-nums">
                  ₹{PRICE_PER_CREDIT}
                </dd>
              </div>
              <div className="flex justify-between border-t border-black/[0.06] pt-2 text-[13.5px]">
                <dt className="font-semibold text-[var(--text-primary)]">Total (incl. GST)</dt>
                <dd className="font-semibold text-[var(--text-primary)] tabular-nums">
                  ₹{totalInr.toLocaleString("en-IN")}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={handlePay}
              className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#2563eb] text-[13px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
            >
              Pay ₹{totalInr.toLocaleString("en-IN")} via {gatewayLabel}
            </button>

            <p className="mt-3 text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
              Secure payment by {gatewayLabel}. Credits are added the moment payment is confirmed.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
