"use client";

import { Activity, AlertTriangle, CheckCircle2, Clock, Play, RotateCcw, XCircle } from "lucide-react";
import type { SupportedPlatformName } from "@social/core";
import { PlatformIcon } from "@/components/platform-icon";

export interface PreviewQueueJob {
  id: string;
  postId: string;
  title: string;
  platform: SupportedPlatformName;
  scheduledLabel: string;
  idempotencyKey: string;
  status: "pending" | "completed" | "retrying" | "failed" | "cancelled";
  attempts: number;
  maxAttempts: number;
  lastError?: string;
}

interface QueueViewProps {
  jobs: PreviewQueueJob[];
  firebaseConfigured: boolean;
  onRunTick: () => void;
  onSimulateRateLimit: (jobId: string) => void;
  onRetryJob: (jobId: string) => void;
  onCancelJob: (jobId: string) => void;
}

const JOB_STATUS_STYLE: Record<
  PreviewQueueJob["status"],
  { label: string; cls: string; icon: React.ComponentType<{ className?: string }> }
> = {
  pending: {
    label: "Pending",
    cls: "border-indigo-200 bg-indigo-50 text-indigo-700",
    icon: Clock,
  },
  retrying: {
    label: "Backoff retry",
    cls: "border-amber-200 bg-amber-50 text-amber-800",
    icon: AlertTriangle,
  },
  completed: {
    label: "Simulated ok",
    cls: "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: CheckCircle2,
  },
  failed: {
    label: "Failed",
    cls: "border-red-200 bg-red-50 text-red-700",
    icon: XCircle,
  },
  cancelled: {
    label: "Cancelled",
    cls: "border-slate-200 bg-slate-100 text-slate-600",
    icon: XCircle,
  },
};

export function QueueView({
  jobs,
  firebaseConfigured,
  onRunTick,
  onSimulateRateLimit,
  onRetryJob,
  onCancelJob,
}: QueueViewProps) {
  const pendingCount = jobs.filter((j) => j.status === "pending" || j.status === "retrying").length;
  const completedCount = jobs.filter((j) => j.status === "completed").length;
  const failedCount = jobs.filter((j) => j.status === "failed").length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4.5 w-4.5 text-[var(--accent-indigo)]" />
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Publishing queue & worker
            </h2>
          </div>
          <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
            {firebaseConfigured
              ? "Connected to Firestore jobs collection. Worker polls due jobs every 15s."
              : "Local queue simulator — idempotency keys and exponential backoff match the Node worker. No live social APIs are called."}
          </p>
        </div>

        <button
          type="button"
          onClick={onRunTick}
          className="brand-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-medium text-white"
        >
          <Play className="h-3.5 w-3.5" />
          <span>Run demo tick</span>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[12px] font-medium text-[var(--text-secondary)]">Due / retrying</div>
          <div className="mt-1 text-[24px] font-semibold text-[var(--text-primary)] tabular-nums">
            {pendingCount}
          </div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[12px] font-medium text-[var(--text-secondary)]">Simulated ok</div>
          <div className="mt-1 text-[24px] font-semibold text-[var(--text-primary)] tabular-nums">
            {completedCount}
          </div>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <div className="text-[12px] font-medium text-[var(--text-secondary)]">Failed</div>
          <div className="mt-1 text-[24px] font-semibold text-[var(--text-primary)] tabular-nums">
            {failedCount}
          </div>
        </div>
      </div>

      {/* Jobs Table */}
      <div className="glass-card rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Scheduled jobs</h3>
          <span className="font-mono text-[11px] text-[var(--text-muted)]">
            Backoff: 5s → 10s → 20s (max 3 attempts)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[12.5px]">
            <thead className="border-b border-black/[0.06] text-[11.5px] font-medium text-[var(--text-muted)]">
              <tr>
                <th className="pb-2.5">Post & destination</th>
                <th className="pb-2.5">Scheduled</th>
                <th className="pb-2.5">Idempotency key</th>
                <th className="pb-2.5">Attempts</th>
                <th className="pb-2.5">Status</th>
                <th className="pb-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {jobs.map((job) => {
                const st = JOB_STATUS_STYLE[job.status];
                const StatusIcon = st.icon;
                return (
                  <tr key={job.id}>
                    <td className="py-3">
                      <div className="flex items-center gap-2.5">
                        <PlatformIcon platform={job.platform} className="h-4 w-4 shrink-0" />
                        <div>
                          <div className="font-medium text-[var(--text-primary)]">{job.title}</div>
                          <div className="text-[11px] text-[var(--text-muted)]">{job.platform}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-[var(--text-secondary)]">{job.scheduledLabel}</td>
                    <td className="py-3">
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--text-secondary)]">
                        {job.idempotencyKey}
                      </code>
                    </td>
                    <td className="py-3 font-mono text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                      {job.attempts}/{job.maxAttempts}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${st.cls}`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {st.label}
                      </span>
                      {job.lastError && (
                        <div className="mt-1 text-[10.5px] text-amber-700">{job.lastError}</div>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {(job.status === "pending" || job.status === "retrying") && (
                          <>
                            <button
                              type="button"
                              onClick={() => onSimulateRateLimit(job.id)}
                              className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
                            >
                              Simulate 429
                            </button>
                            <button
                              type="button"
                              onClick={() => onCancelJob(job.id)}
                              className="rounded-lg border border-black/[0.08] bg-white px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        {(job.status === "failed" || job.status === "cancelled") && (
                          <button
                            type="button"
                            onClick={() => onRetryJob(job.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-medium text-[var(--accent-indigo)]"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Retry
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
