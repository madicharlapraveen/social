"use client";

import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, CircleDashed, RefreshCw } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";

interface AnalyticsPayload {
  metrics: {
    connectedChannels: number;
    conversations: number;
    leads: number;
    orders: number;
    paidOrders: number;
    revenueInr: number;
    activeRules: number;
  };
  channelRevenue: Record<string, number>;
  workflowReady: {
    metaWebhookConfigured: boolean;
    whatsappConfigured: boolean;
    aiConfigured: boolean;
  };
}

interface ChannelsStatusPayload {
  connectedCount: number;
  workflows: {
    inboxLive: boolean;
    autoReplyLive: boolean;
    ordersReady: boolean;
    analyticsLive: boolean;
    storageReady: boolean;
  };
}

export function GrowthAnalyticsView() {
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [channels, setChannels] = useState<ChannelsStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const auth = getFirebaseAuth();
      const user = auth?.currentUser;
      if (!user) {
        setSignedIn(false);
        setLoading(false);
        return;
      }
      setSignedIn(true);
      const token = await user.getIdToken();
      const headers = { Authorization: `Bearer ${token}` };

      const [aRes, cRes] = await Promise.all([
        fetch("/api/analytics/summary", { headers }),
        fetch("/api/channels/status", { headers }),
      ]);
      if (aRes.ok) {
        setAnalytics((await aRes.json()) as AnalyticsPayload);
      }
      if (cRes.ok) {
        setChannels((await cRes.json()) as ChannelsStatusPayload);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const m = analytics?.metrics ?? {
    connectedChannels: 0,
    conversations: 0,
    leads: 0,
    orders: 0,
    paidOrders: 0,
    revenueInr: 0,
    activeRules: 0,
  };

  const maxRev = Math.max(
    1,
    ...Object.values(analytics?.channelRevenue ?? { WhatsApp: 0, Instagram: 0, Facebook: 0, Manual: 0 })
  );

  const pipelineSteps = [
    { label: "Channels", ready: Boolean((channels?.connectedCount ?? 0) > 0 || analytics?.workflowReady.whatsappConfigured) },
    { label: "Inbox", ready: Boolean(channels?.workflows.inboxLive) },
    { label: "AI Rules", ready: Boolean(channels?.workflows.autoReplyLive) },
    { label: "Orders", ready: true },
    { label: "Analytics", ready: Boolean(signedIn) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
            Analytics
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Live metrics across connected channels, conversations, leads, orders and revenue.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refresh()}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-black/[0.1] bg-white px-3.5 text-[12.5px] font-medium text-slate-800 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Connected Workflow Health */}
      <section className="rounded-xl border border-black/[0.08] bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
            Connected workflow pipeline
          </h3>
          <span className="text-[11.5px] text-[var(--text-muted)]">
            {signedIn ? "Synced with /api/channels/status" : "Sign in to load live status"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pipelineSteps.map((step, idx) => (
            <div key={step.label} className="flex items-center gap-2">
              <div
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium ${
                  step.ready
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-black/[0.08] bg-slate-50 text-[var(--text-muted)]"
                }`}
              >
                {step.ready ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <CircleDashed className="h-3.5 w-3.5 text-slate-400" />
                )}
                <span>{step.label}</span>
              </div>
              {idx < pipelineSteps.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Revenue (paid + delivered)", value: `₹${m.revenueInr.toLocaleString("en-IN")}` },
          { label: "Orders", value: `${m.orders}` },
          { label: "Leads captured", value: `${m.leads}` },
          { label: "Conversations", value: `${m.conversations}` },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="text-[12px] text-[var(--text-muted)]">{kpi.label}</div>
            <div className="mt-1.5 text-[28px] font-semibold leading-none text-[var(--text-primary)] tabular-nums">
              {kpi.value}
            </div>
          </div>
        ))}
      </section>

      {/* Revenue by Channel */}
      <section className="rounded-xl border border-black/[0.08] bg-white p-5">
        <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
          Revenue by channel
        </h3>
        <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
          Calculated live from paid and delivered orders in Firestore.
        </p>

        <div className="mt-4 space-y-3">
          {(["WhatsApp", "Instagram", "Facebook", "Manual"] as const).map((channel) => {
            const val = analytics?.channelRevenue?.[channel] ?? 0;
            const pct = Math.round((val / maxRev) * 100);
            return (
              <div key={channel} className="space-y-1">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-medium text-[var(--text-primary)]">{channel}</span>
                  <span className="font-mono font-medium text-[var(--text-secondary)] tabular-nums">
                    ₹{val.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#2563eb] transition-[width]"
                    style={{ width: `${val > 0 ? Math.max(4, pct) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
