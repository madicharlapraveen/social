"use client";

import { useState } from "react";
import { Building2, CheckCircle2, Crown, ShieldCheck, Store, Users } from "lucide-react";

export type PanelTier = "superadmin" | "agency_admin" | "client_admin" | "staff_user";

interface SaasPanelsViewProps {
  tier: PanelTier;
  onChangeTier: (tier: PanelTier) => void;
  activeBrandName: string;
  pendingApprovalCount: number;
  onOpenApprovals: () => void;
}

const MARKETERS = [
  {
    id: "marketer-a",
    name: "Digital Marketer A",
    clients: ["Hospital", "Dental Clinic", "Restaurant"],
    note: "Only sees assigned clients (strict brandIds claim)",
  },
  {
    id: "marketer-b",
    name: "Digital Marketer B",
    clients: ["Gym", "Real Estate", "Hotel"],
    note: "Only sees assigned clients (strict brandIds claim)",
  },
];

export function SaasPanelsView({
  tier,
  onChangeTier,
  activeBrandName,
  pendingApprovalCount,
  onOpenApprovals,
}: SaasPanelsViewProps) {
  const [selectedMarketerId, setSelectedMarketerId] = useState<string>("marketer-a");

  return (
    <div className="space-y-4">
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--accent-indigo)]">
            <ShieldCheck className="h-4 w-4" />
            <span>4-Dashboard SaaS Hierarchy (server Custom Claims enforced in production)</span>
          </div>
          <h2 className="mt-1 text-[16px] font-semibold text-[var(--text-primary)]">
            How the four dashboards work together
          </h2>
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-black/[0.08] bg-white/80 p-1">
          {[
            { id: "superadmin" as const, label: "Super Admin", icon: Crown },
            { id: "agency_admin" as const, label: "Agency Admin", icon: Building2 },
            { id: "client_admin" as const, label: "Client Admin", icon: Store },
            { id: "staff_user" as const, label: "Staff / User", icon: Users },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTier(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  tier === item.id
                    ? "bg-[var(--text-primary)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Visual Architecture Map matching exact 4-dashboard diagram */}
      <section className="glass-card space-y-3 rounded-2xl p-5">
        <button
          type="button"
          onClick={() => onChangeTier("superadmin")}
          className={`w-full rounded-2xl border p-4 text-center transition-colors ${
            tier === "superadmin"
              ? "border-[var(--accent-indigo)] bg-indigo-50/75"
              : "border-black/[0.07] bg-white/75 hover:border-[var(--accent-indigo)]/35"
          }`}
        >
          <span className="inline-flex rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10.5px] font-medium text-[var(--accent-indigo)]">
            Platform owner
          </span>
          <div className="mt-1.5 text-[15px] font-semibold text-slate-900">
            Super Admin — Ai Space
          </div>
          <div className="mt-0.5 text-[12px] text-slate-600">
            Controls the SaaS platform, plans, usage and organizations.
          </div>
        </button>

        <div className="text-center text-[12px] text-[var(--text-muted)]" aria-hidden="true">
          ↓
        </div>

        <div
          className={`rounded-2xl border p-4 transition-colors ${
            tier === "agency_admin"
              ? "border-[var(--accent-indigo)] bg-indigo-50/55"
              : "border-black/[0.07] bg-white/70"
          }`}
        >
          <button
            type="button"
            onClick={() => onChangeTier("agency_admin")}
            className="w-full text-left"
          >
            <div className="text-[14.5px] font-semibold text-slate-900">Agency Admin</div>
            <div className="mt-0.5 text-[12px] text-slate-600">
              Creates clients, invites marketers, assigns clients and manages agency operations.
            </div>
          </button>

          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-black/[0.06] pt-3 md:grid-cols-2">
            {MARKETERS.map((m) => {
              const active = selectedMarketerId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedMarketerId(m.id);
                    onChangeTier("agency_admin");
                  }}
                  className={`rounded-xl border p-3.5 text-left transition-colors ${
                    active
                      ? "border-[var(--accent-indigo)]/50 bg-white shadow-sm"
                      : "border-black/[0.06] bg-white/75 hover:bg-white"
                  }`}
                >
                  <div className="text-[13.5px] font-semibold text-slate-900">{m.name}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {m.clients.map((c) => (
                      <span
                        key={c}
                        className="rounded-md border border-black/[0.06] bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                  <div className="mt-2 text-[11px] text-slate-500">{m.note}</div>
                </button>
              );
            })}
          </div>
          <div className="mt-2.5 text-[11.5px] text-slate-500">
            Each marketer only sees assigned clients.
          </div>
        </div>

        <div className="text-center text-[12px] text-[var(--text-muted)]" aria-hidden="true">
          ↓
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <button
            type="button"
            onClick={() => onChangeTier("client_admin")}
            className={`rounded-2xl border p-4 text-left transition-colors ${
              tier === "client_admin"
                ? "border-[var(--accent-indigo)] bg-indigo-50/70"
                : "border-black/[0.07] bg-white/75 hover:border-[var(--accent-indigo)]/35"
            }`}
          >
            <div className="text-[14px] font-semibold text-slate-900">Client Admin</div>
            <div className="mt-0.5 text-[12px] text-slate-600">
              Reviews content, approves posts and views reports.
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChangeTier("staff_user")}
            className={`rounded-2xl border p-4 text-left transition-colors ${
              tier === "staff_user"
                ? "border-[var(--accent-indigo)] bg-indigo-50/70"
                : "border-black/[0.07] bg-white/75 hover:border-[var(--accent-indigo)]/35"
            }`}
          >
            <div className="text-[14px] font-semibold text-slate-900">Staff / User</div>
            <div className="mt-0.5 text-[12px] text-slate-600">
              Creates designs, content, handles inbox and assigned tasks.
            </div>
          </button>
        </div>
      </section>

      {/* Active Role Summary Card */}
      {tier === "client_admin" && (
        <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
          <div>
            <div className="text-[12px] font-medium text-[var(--text-muted)]">Client Admin View</div>
            <h3 className="mt-0.5 text-[16px] font-semibold text-[var(--text-primary)]">
              {activeBrandName}
            </h3>
            <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
              Only shows {activeBrandName}&apos;s approvals, scheduled calendar, and reports.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenApprovals}
            className="brand-gradient-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[12.5px] font-medium text-white"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Review {pendingApprovalCount} pending post{pendingApprovalCount === 1 ? "" : "s"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
