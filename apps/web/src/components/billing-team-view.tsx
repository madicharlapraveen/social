"use client";

import { CreditCard, Shield, Users } from "lucide-react";
import { PLAN_CATALOG, type PlanId } from "@social/core";

const PLAN_ORDER: PlanId[] = ["starter", "growth", "business", "agency"];

const TEAM_SAMPLE = [
  { name: "Workspace Owner", role: "owner", scope: "All brands · billing & settings" },
  { name: "Riya Menon", role: "manager", scope: "Aurora Dental Studio · content & inbox" },
  { name: "Karthik Rao", role: "creator", scope: "Aurora Dental Studio · drafts only" },
  { name: "Dr. Kavya Nair", role: "client_approver", scope: "Aurora Dental Studio · approve only" },
];

export function BillingTeamView() {
  return (
    <div className="space-y-5">
      {/* Agency Team & Approval Portal */}
      <section className="glass-card rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="h-4.5 w-4.5 text-[var(--accent-indigo)]" />
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Team & client approval portal
            </h2>
          </div>
          <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent-indigo)]">
            RBAC enforced server-side
          </span>
        </div>
        <p className="mb-4 text-[12.5px] text-[var(--text-muted)]">
          Client approvers only access their assigned brand and cannot view other agency clients or billing.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-[13px]">
            <thead className="border-b border-black/[0.06] text-[11.5px] font-medium text-[var(--text-muted)]">
              <tr>
                <th className="pb-2">Member</th>
                <th className="pb-2">Role</th>
                <th className="pb-2">Brand scope</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {TEAM_SAMPLE.map((m) => (
                <tr key={m.name}>
                  <td className="py-2.5 font-medium text-[var(--text-primary)]">{m.name}</td>
                  <td className="py-2.5">
                    <code className="inline-flex items-center gap-1 rounded-md border border-black/[0.06] bg-white px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                      <Shield className="h-3 w-3 text-[var(--accent-indigo)]" />
                      {m.role}
                    </code>
                  </td>
                  <td className="py-2.5 text-[var(--text-secondary)]">{m.scope}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Plans & Razorpay Billing Readiness */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4.5 w-4.5 text-[var(--accent-indigo)]" />
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Pilot plans (Razorpay webhook ready)
            </h3>
          </div>
          <span className="text-[11.5px] text-[var(--text-muted)]">
            Pricing hypotheses only — enforced server-side via @social/core
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {PLAN_ORDER.map((id) => {
            const plan = PLAN_CATALOG[id];
            return (
              <div
                key={plan.id}
                className={`glass-card flex flex-col justify-between rounded-2xl p-4 ${
                  plan.id === "agency" ? "ring-1 ring-[var(--accent-indigo)]/35" : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                      {plan.name}
                    </span>
                    <span className="text-[10.5px] font-medium text-[var(--text-muted)]">
                      {plan.label}
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="text-[24px] font-semibold text-[var(--text-primary)] tabular-nums">
                      ₹{plan.monthlyPriceInr.toLocaleString("en-IN")}
                    </span>
                    <span className="text-[11.5px] text-[var(--text-muted)]">/month</span>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-[12px] text-[var(--text-secondary)]">
                    <li>{plan.maxBrands} brand{plan.maxBrands > 1 ? "s" : ""}</li>
                    <li>{plan.maxSocialAccounts} connected accounts</li>
                    <li>{plan.monthlyAiCredits} AI credits / month</li>
                    <li>{plan.storageQuotaGb} GB media storage</li>
                    <li>
                      Client approval portal: {plan.clientApprovalPortal ? "Included" : "Upgrade"}
                    </li>
                  </ul>
                </div>
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-1.5 text-center text-[11px] font-medium text-amber-800">
                  Razorpay keys pending
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
