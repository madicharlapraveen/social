"use client";

import { useState } from "react";
import { BarChart3, Download, Info } from "lucide-react";

interface AnalyticsViewProps {
  brandName: string;
  metaConfigured: boolean;
  metaApiVersion: string;
}

const METRIC_CARDS = [
  {
    key: "media_views",
    label: "Media Views",
    definition: "Replaces legacy reach/impressions metrics across Meta Graph API v26–v27.",
  },
  {
    key: "viewers",
    label: "Unique Viewers",
    definition: "Distinct accounts that viewed owned Reels, posts, or Stories where exposed.",
  },
  {
    key: "engagement",
    label: "Interactions",
    definition: "Likes, comments, shares, and saves returned by official platform insights APIs.",
  },
  {
    key: "leads",
    label: "Enquiries attributed",
    definition: "Voluntary enquiries captured from supported comments and DMs.",
  },
];

export function AnalyticsView({
  brandName,
  metaConfigured,
  metaApiVersion,
}: AnalyticsViewProps) {
  const [range, setRange] = useState<"7d" | "30d" | "90d">("30d");

  function handleExportCsv() {
    const retrievedAt = new Date().toISOString();
    const header = "Metric,Value,Status,Source,Range,RetrievedAt";
    const rows = METRIC_CARDS.map(
      (m) =>
        `"${m.label}","","${metaConfigured ? "awaiting_oauth_token" : "not_connected"}","Meta Graph API ${metaApiVersion}","${range}","${retrievedAt}"`
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analytics-${brandName.toLowerCase().replace(/\s+/g, "-")}-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4.5 w-4.5 text-[var(--accent-indigo)]" />
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Analytics & reports
            </h2>
          </div>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
            {brandName} · Source: official Meta Graph API {metaApiVersion} insights (no fabricated numbers)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-black/[0.08] bg-white/80 p-0.5">
            {(["7d", "30d", "90d"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium ${
                  range === r ? "bg-[var(--text-primary)] text-white" : "text-[var(--text-secondary)]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white px-3 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Honest Metric Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {METRIC_CARDS.map((card) => (
          <div key={card.key} className="glass-card rounded-2xl p-4">
            <div className="text-[12px] font-medium text-[var(--text-secondary)]">{card.label}</div>
            <div className="mt-2 font-mono text-[24px] font-semibold text-[var(--text-muted)] tabular-nums">
              —
            </div>
            <div className="mt-1 inline-flex rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-800">
              {metaConfigured ? "Awaiting account token" : "Not connected"}
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--text-muted)]">
              {card.definition}
            </p>
          </div>
        ))}
      </div>

      <div className="glass-card flex items-start gap-3 rounded-2xl p-4 text-[12.5px] text-[var(--text-secondary)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-indigo)]" />
        <p>
          We never mix demo numbers into live customer workspaces. Once you connect an eligible Instagram Business/Creator account or Facebook Page via Meta OAuth, this dashboard displays live provider-returned metrics with source, date range, and retrieval timestamps.
        </p>
      </div>
    </div>
  );
}
