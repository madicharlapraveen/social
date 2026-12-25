"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, Search, Trash2, X } from "lucide-react";
import type { User } from "firebase/auth";
import {
  DEFAULT_SITE_SETTINGS,
  type SiteSettingsPayload,
} from "@/lib/site-settings-shared";

interface VendorRow {
  id: string;
  name: string;
  ownerEmail: string;
  planId: string;
  status: "active" | "suspended";
  planEndsAt: string;
  remarks: string;
  credits: number;
  counts: { leads: number; orders: number; bookings: number };
}

export function VendorsPlansTab({ user }: { user: User }) {
  const [vendors, setVendors] = useState<VendorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  // Add Vendor Modal
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPlan, setNewPlan] = useState("starter");
  const [newCredits, setNewCredits] = useState("600");
  const [newEndsAt, setNewEndsAt] = useState("");

  // Assign Plan Modal
  const [planVendor, setPlanVendor] = useState<VendorRow | null>(null);
  const [assignPlan, setAssignPlan] = useState("growth");
  const [assignCredits, setAssignCredits] = useState("2000");
  const [assignEndsAt, setAssignEndsAt] = useState("");
  const [assignRemarks, setAssignRemarks] = useState("");

  const loadVendors = useCallback(async () => {
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/superadmin/vendors", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { vendors?: VendorRow[] };
      if (data.vendors) setVendors(data.vendors);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadVendors();
  }, [loadVendors]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return vendors;
    return vendors.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.ownerEmail.toLowerCase().includes(q) ||
        v.planId.toLowerCase().includes(q)
    );
  }, [vendors, search]);

  async function handleCreateVendor(e: FormEvent) {
    e.preventDefault();
    const token = await user.getIdToken();
    const res = await fetch("/api/superadmin/vendors", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: newName,
        ownerEmail: newEmail,
        planId: newPlan,
        credits: Number(newCredits) || 600,
        planEndsAt: newEndsAt,
      }),
    });
    if (res.ok) {
      setNotice(`Created vendor "${newName}" with ${newCredits} credits.`);
      setNewName("");
      setNewEmail("");
      setAddOpen(false);
      await loadVendors();
    }
  }

  async function handleAssignPlan(e: FormEvent) {
    e.preventDefault();
    if (!planVendor) return;
    const token = await user.getIdToken();
    const res = await fetch("/api/superadmin/vendors", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        orgId: planVendor.id,
        planId: assignPlan,
        planEndsAt: assignEndsAt,
        creditsToAdd: Number(assignCredits) || 0,
        remarks: assignRemarks,
      }),
    });
    if (res.ok) {
      setNotice(`Updated plan for "${planVendor.name}" (+${assignCredits} credits).`);
      setPlanVendor(null);
      await loadVendors();
    }
  }

  async function handleToggleStatus(v: VendorRow) {
    const nextStatus = v.status === "suspended" ? "active" : "suspended";
    const token = await user.getIdToken();
    await fetch("/api/superadmin/vendors", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ orgId: v.id, status: nextStatus }),
    });
    setVendors((prev) =>
      prev.map((item) => (item.id === v.id ? { ...item, status: nextStatus } : item))
    );
  }

  async function handleDelete(v: VendorRow) {
    const token = await user.getIdToken();
    await fetch(`/api/superadmin/vendors?orgId=${encodeURIComponent(v.id)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    setVendors((prev) => prev.filter((item) => item.id !== v.id));
  }

  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vendor, email or plan"
            className="h-9 w-72 rounded-xl border border-black/[0.08] bg-white pl-9 pr-3 text-[13px] outline-none focus:border-[#2563eb]"
          />
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563eb] px-4 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add New Vendor</span>
        </button>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/85 px-4 py-2 text-[12.5px] font-medium text-blue-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="glass-card overflow-x-auto rounded-2xl p-5">
        {loading ? (
          <p className="py-6 text-center text-[13px] text-[var(--text-muted)]">Loading vendors…</p>
        ) : (
          <table className="w-full min-w-[780px] text-left text-[13px]">
            <thead className="border-b border-black/[0.06] text-[11.5px] font-medium text-[var(--text-muted)]">
              <tr>
                <th className="py-2.5 pr-3">Vendor / Organization</th>
                <th className="py-2.5 pr-3">Plan & Credits</th>
                <th className="py-2.5 pr-3">Usage (Leads / Orders / Bookings)</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {filtered.map((v) => (
                <tr key={v.id}>
                  <td className="py-3 pr-3">
                    <div className="font-semibold text-[var(--text-primary)]">{v.name}</div>
                    <div className="font-mono text-[11px] text-[var(--text-muted)]">
                      {v.ownerEmail || v.id}
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <div className="font-medium capitalize text-[var(--text-primary)]">
                      {v.planId.replace("_", " ")} ·{" "}
                      <span className="font-mono tabular-nums">{v.credits} cr</span>
                    </div>
                    {v.planEndsAt && (
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Ends {v.planEndsAt}
                      </div>
                    )}
                  </td>
                  <td className="py-3 pr-3 font-mono text-[12px] text-[var(--text-secondary)] tabular-nums">
                    {v.counts.leads} leads · {v.counts.orders} orders · {v.counts.bookings} bookings
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                        v.status === "suspended"
                          ? "bg-red-50 text-red-700"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {v.status}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPlanVendor(v);
                          setAssignPlan(v.planId);
                          setAssignEndsAt(v.planEndsAt);
                          setAssignRemarks(v.remarks);
                        }}
                        className="rounded-lg border border-black/[0.1] bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-800 hover:bg-slate-50"
                      >
                        Plan
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleStatus(v)}
                        className="rounded-lg border border-black/[0.1] bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {v.status === "suspended" ? "Activate" : "Suspend"}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${v.name}`}
                        onClick={() => void handleDelete(v)}
                        className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add New Vendor Modal */}
      {addOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleCreateVendor}
            className="w-full max-w-md space-y-3 rounded-2xl border border-black/[0.08] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold">Add New Vendor</h3>
              <button type="button" onClick={() => setAddOpen(false)} aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Business / Vendor Name"
              className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px]"
            />
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Admin Email (optional)"
              className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px]"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newPlan}
                onChange={(e) => setNewPlan(e.target.value)}
                className="h-9 rounded-lg border border-black/[0.1] bg-white px-2.5 text-[13px]"
              >
                <option value="starter">Starter</option>
                <option value="growth">Growth</option>
                <option value="agency">Agency</option>
              </select>
              <input
                type="number"
                value={newCredits}
                onChange={(e) => setNewCredits(e.target.value)}
                placeholder="Initial Credits"
                className="h-9 rounded-lg border border-black/[0.1] px-3 text-[13px]"
              />
            </div>
            <input
              type="date"
              value={newEndsAt}
              onChange={(e) => setNewEndsAt(e.target.value)}
              className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px]"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-lg border border-black/[0.1] px-3 py-1.5 text-[12.5px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#2563eb] px-4 py-1.5 text-[12.5px] font-medium text-white"
              >
                Create Vendor
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Manual Plan Modal */}
      {planVendor && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleAssignPlan}
            className="w-full max-w-md space-y-3 rounded-2xl border border-black/[0.08] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold">Manual Plan — {planVendor.name}</h3>
              <button type="button" onClick={() => setPlanVendor(null)} aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={assignPlan}
                onChange={(e) => setAssignPlan(e.target.value)}
                className="h-9 rounded-lg border border-black/[0.1] bg-white px-2.5 text-[13px]"
              >
                <option value="free_trial">Free trial</option>
                <option value="starter">Starter</option>
                <option value="growth">Growth</option>
                <option value="agency">Agency</option>
              </select>
              <input
                type="number"
                value={assignCredits}
                onChange={(e) => setAssignCredits(e.target.value)}
                placeholder="Credits to add"
                className="h-9 rounded-lg border border-black/[0.1] px-3 text-[13px]"
              />
            </div>
            <input
              type="date"
              value={assignEndsAt}
              onChange={(e) => setAssignEndsAt(e.target.value)}
              className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px]"
            />
            <input
              value={assignRemarks}
              onChange={(e) => setAssignRemarks(e.target.value)}
              placeholder="Remarks (e.g. UPI / Cash payment received)"
              className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px]"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPlanVendor(null)}
                className="rounded-lg border border-black/[0.1] px-3 py-1.5 text-[12.5px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#2563eb] px-4 py-1.5 text-[12.5px] font-medium text-white"
              >
                Save Plan & Credits
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function SiteReviewsTab({ user }: { user: User }) {
  const [settings, setSettings] = useState<SiteSettingsPayload>(DEFAULT_SITE_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/superadmin/site-settings");
        if (res.ok) {
          setSettings((await res.json()) as SiteSettingsPayload);
        }
      } catch {
        // Keep defaults
      }
    })();
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/superadmin/site-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setNotice("Saved Testimonials to Firestore — live immediately on /welcome.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="glass-card mt-4 space-y-5 rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Site Testimonials & Reviews Engine
          </h3>
          <p className="text-[12.5px] text-[var(--text-muted)]">
            Changes reflect immediately on your public Home Page (`/welcome`).
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#2563eb] px-5 py-2 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8]"
        >
          {saving ? "Saving…" : "Save All Settings"}
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-[12.5px] font-medium text-emerald-800">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-[12px] font-medium">Section Title</label>
          <input
            value={settings.testimonialsTitle}
            onChange={(e) => setSettings({ ...settings, testimonialsTitle: e.target.value })}
            className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 text-[13px]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-medium">Section Subtitle</label>
          <input
            value={settings.testimonialsSubtitle}
            onChange={(e) => setSettings({ ...settings, testimonialsSubtitle: e.target.value })}
            className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 text-[13px]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {settings.testimonials.map((item, idx) => (
          <div
            key={idx}
            className="space-y-2.5 rounded-xl border border-black/[0.08] bg-white/80 p-4"
          >
            <div className="text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Testimonial {idx + 1}
            </div>
            <input
              value={item.clientName}
              onChange={(e) => {
                const next = [...settings.testimonials];
                next[idx] = { ...item, clientName: e.target.value };
                setSettings({ ...settings, testimonials: next });
              }}
              placeholder="Client Name"
              className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 text-[13px]"
            />
            <input
              value={item.roleCompany}
              onChange={(e) => {
                const next = [...settings.testimonials];
                next[idx] = { ...item, roleCompany: e.target.value };
                setSettings({ ...settings, testimonials: next });
              }}
              placeholder="Role / Company"
              className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 text-[13px]"
            />
            <textarea
              rows={3}
              value={item.reviewText}
              onChange={(e) => {
                const next = [...settings.testimonials];
                next[idx] = { ...item, reviewText: e.target.value };
                setSettings({ ...settings, testimonials: next });
              }}
              placeholder="Review Text"
              className="w-full rounded-lg border border-black/[0.1] bg-white p-2.5 text-[12.5px]"
            />
          </div>
        ))}
      </div>
    </form>
  );
}
