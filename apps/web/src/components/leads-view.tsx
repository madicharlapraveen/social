"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Plus, QrCode, Trash2, X } from "lucide-react";
import type { PreviewLead } from "@/lib/preview-data";
import { getFirebaseAuth } from "@/lib/firebase-client";

const STAGES: PreviewLead["stage"][] = ["New", "Qualified", "Contacted", "Follow-up", "Converted"];

const STAGE_THEME: Record<
  PreviewLead["stage"],
  { bar: string; headerBg: string; badge: string }
> = {
  New: {
    bar: "bg-blue-500",
    headerBg: "bg-blue-50/90",
    badge: "bg-blue-100/80 text-blue-700",
  },
  Qualified: {
    bar: "bg-violet-500",
    headerBg: "bg-violet-50/90",
    badge: "bg-violet-100/80 text-violet-700",
  },
  Contacted: {
    bar: "bg-amber-500",
    headerBg: "bg-amber-50/90",
    badge: "bg-amber-100/80 text-amber-800",
  },
  "Follow-up": {
    bar: "bg-pink-500",
    headerBg: "bg-pink-50/90",
    badge: "bg-pink-100/80 text-pink-700",
  },
  Converted: {
    bar: "bg-emerald-500",
    headerBg: "bg-emerald-50/90",
    badge: "bg-emerald-100/80 text-emerald-700",
  },
};

interface LeadsViewProps {
  leads: PreviewLead[];
  onAddLead: (lead: PreviewLead) => void;
  onUpdateStage: (id: string, stage: PreviewLead["stage"]) => void;
  onDeleteLead: (id: string) => void;
}

export function LeadsView({ leads, onAddLead, onUpdateStage, onDeleteLead }: LeadsViewProps) {
  const [viewMode, setViewMode] = useState<"pipeline" | "table" | "groups" | "fields">("pipeline");
  const [showAdd, setShowAdd] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrPhone, setQrPhone] = useState("919848012345");
  const [qrPrefill, setQrPrefill] = useState("Hi! I would like to know more about your services.");
  const [groups, setGroups] = useState<Array<{ id: string; name: string; count: number }>>([
    { id: "grp-1", name: "VIP Customers", count: 14 },
    { id: "grp-2", name: "Weekend Appointments", count: 28 },
    { id: "grp-3", name: "Instagram Enquiries", count: 19 },
  ]);
  const [newGroup, setNewGroup] = useState("");
  const [customFields, setCustomFields] = useState<Array<{ key: string; label: string; type: string }>>([
    { key: "field_1", label: "City / Area", type: "text" },
    { key: "field_2", label: "Preferred Language", type: "select" },
    { key: "field_3", label: "Service Interest", type: "text" },
  ]);
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [liveLeads, setLiveLeads] = useState<PreviewLead[] | null>(null);
  const [name, setName] = useState("");
  const [source, setSource] = useState("Instagram comment");
  const [enquiry, setEnquiry] = useState("");

  const loadLiveLeads = useCallback(async () => {
    try {
      const user = getFirebaseAuth()?.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch("/api/leads", { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return;
      const data = (await res.json()) as {
        leads?: PreviewLead[];
        groups?: Array<{ id: string; name: string; count: number }> | null;
        customFields?: Array<{ key: string; label: string; type: string }> | null;
      };
      if (Array.isArray(data.leads) && data.leads.length > 0) setLiveLeads(data.leads);
      if (Array.isArray(data.groups) && data.groups.length > 0) setGroups(data.groups);
      if (Array.isArray(data.customFields) && data.customFields.length > 0) {
        setCustomFields(data.customFields);
      }
    } catch {
      // Keep preview fallback
    }
  }, []);

  useEffect(() => {
    void loadLiveLeads();
  }, [loadLiveLeads]);

  const displayedLeads = liveLeads ?? leads;

  function handleExportCsv() {
    const header = "Name,Source,Enquiry,Stage,AssignedTo";
    const rows = displayedLeads.map((l) =>
      [l.name, l.source, l.enquiry, l.stage, l.assignedTo]
        .map((v) => `"${v.replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "social-by-aispace-leads.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCreate() {
    if (!name.trim() || !enquiry.trim()) return;
    const optimistic: PreviewLead = {
      id: `lead-${Date.now()}`,
      name: name.trim(),
      source: source.trim() || "Direct enquiry",
      enquiry: enquiry.trim(),
      stage: "New",
      assignedTo: "Unassigned",
    };
    onAddLead(optimistic);
    if (liveLeads) setLiveLeads((prev) => [optimistic, ...(prev ?? [])]);
    setName("");
    setEnquiry("");
    setShowAdd(false);

    const user = getFirebaseAuth()?.currentUser;
    if (user) {
      const token = await user.getIdToken();
      await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(optimistic),
      });
      void loadLiveLeads();
    }
  }

  return (
    <div className="space-y-4">
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Leads & CRM pipeline (Preview)
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
            Voluntarily supplied enquiries only — no scraping of follower lists or hidden profile data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-black/[0.08] bg-white/80 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("pipeline")}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-medium ${
                viewMode === "pipeline" ? "bg-[var(--text-primary)] text-white" : "text-[var(--text-secondary)]"
              }`}
            >
              Pipeline
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-medium ${
                viewMode === "table" ? "bg-[var(--text-primary)] text-white" : "text-[var(--text-secondary)]"
              }`}
            >
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode("groups")}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-medium ${
                viewMode === "groups" ? "bg-[var(--text-primary)] text-white" : "text-[var(--text-secondary)]"
              }`}
            >
              Groups
            </button>
            <button
              type="button"
              onClick={() => setViewMode("fields")}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-medium ${
                viewMode === "fields" ? "bg-[var(--text-primary)] text-white" : "text-[var(--text-secondary)]"
              }`}
            >
              Custom Fields
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowQr(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white px-3 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-slate-50"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>QR Code</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white px-3 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="brand-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-[12px] font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add lead</span>
          </button>
        </div>
      </div>

      {showAdd && (
        <div className="glass-card rounded-2xl p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              id="lead-name"
              name="leadName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contact name"
              className="h-9 rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] outline-none"
            />
            <input
              id="lead-source"
              name="leadSource"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Source (e.g., Instagram DM)"
              className="h-9 rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] outline-none"
            />
            <input
              id="lead-enquiry"
              name="leadEnquiry"
              value={enquiry}
              onChange={(e) => setEnquiry(e.target.value)}
              placeholder="Voluntary enquiry summary"
              className="h-9 rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] outline-none"
            />
            <button
              type="button"
              onClick={handleCreate}
              className="h-9 rounded-xl bg-[var(--text-primary)] px-4 text-[12.5px] font-medium text-white"
            >
              Save lead
            </button>
          </div>
        </div>
      )}

      {viewMode === "groups" && (
        <div className="glass-card space-y-4 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                Contact Groups ({groups.length})
              </h3>
              <p className="text-[12px] text-[var(--text-muted)]">
                Segment contacts for targeted WhatsApp Broadcasts and Google Sheets sync.
              </p>
            </div>
            <div className="flex gap-2">
              <input
                value={newGroup}
                onChange={(e) => setNewGroup(e.target.value)}
                placeholder="New group name..."
                className="h-9 rounded-xl border border-black/[0.1] bg-white px-3 text-[12.5px] outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const clean = newGroup.trim();
                  if (!clean) return;
                  setGroups((prev) => [...prev, { id: `grp-${Date.now()}`, name: clean, count: 0 }]);
                  setNewGroup("");
                  const user = getFirebaseAuth()?.currentUser;
                  if (user) {
                    void user.getIdToken().then((token) =>
                      fetch("/api/leads", {
                        method: "POST",
                        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                        body: JSON.stringify({ kind: "group", name: clean }),
                      })
                    );
                  }
                }}
                className="brand-gradient-btn h-9 rounded-xl px-3.5 text-[12px] font-medium text-white"
              >
                Add Group
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {groups.map((g) => (
              <div key={g.id} className="rounded-xl border border-black/[0.08] bg-white p-4">
                <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">{g.name}</div>
                <div className="mt-1 text-[12px] text-[var(--text-muted)]">{g.count} contacts</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {viewMode === "fields" && (
        <div className="glass-card space-y-4 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                Custom Fields (Personalization Variables)
              </h3>
              <p className="text-[12px] text-[var(--text-muted)]">
                Map `field_1`..`field_N` in WhatsApp Templates and Google Sheets Outbound Scripts.
              </p>
            </div>
            <div className="flex gap-2">
              <input
                value={newFieldLabel}
                onChange={(e) => setNewFieldLabel(e.target.value)}
                placeholder="e.g. Clinic Branch"
                className="h-9 rounded-xl border border-black/[0.1] bg-white px-3 text-[12.5px] outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const clean = newFieldLabel.trim();
                  if (!clean) return;
                  setCustomFields((prev) => [
                    ...prev,
                    { key: `field_${prev.length + 1}`, label: clean, type: "text" },
                  ]);
                  setNewFieldLabel("");
                  const user = getFirebaseAuth()?.currentUser;
                  if (user) {
                    void user.getIdToken().then((token) =>
                      fetch("/api/leads", {
                        method: "POST",
                        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                        body: JSON.stringify({ kind: "field", label: clean }),
                      })
                    );
                  }
                }}
                className="brand-gradient-btn h-9 rounded-xl px-3.5 text-[12px] font-medium text-white"
              >
                Add Field
              </button>
            </div>
          </div>
          <div className="divide-y divide-black/[0.06] rounded-xl border border-black/[0.08] bg-white px-4">
            {customFields.map((cf) => (
              <div key={cf.key} className="flex items-center justify-between py-2.5 text-[12.5px]">
                <div>
                  <span className="font-mono font-semibold text-[#2563eb]">{cf.key}</span>
                  <span className="ml-3 text-[var(--text-primary)]">{cf.label}</span>
                </div>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                  {cf.type}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {showQr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                Scan QR Code to Start WhatsApp Chat
              </h3>
              <button type="button" onClick={() => setShowQr(false)} className="rounded p-1 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-[11.5px] font-medium">WhatsApp Number (with country code)</label>
                <input
                  value={qrPhone}
                  onChange={(e) => setQrPhone(e.target.value.replace(/[^\d]/g, ""))}
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 font-mono text-[12.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11.5px] font-medium">Prefilled Message</label>
                <input
                  value={qrPrefill}
                  onChange={(e) => setQrPrefill(e.target.value)}
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[12.5px]"
                />
              </div>
              <div className="flex flex-col items-center rounded-xl border border-black/[0.08] bg-slate-50 p-4">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                    `https://wa.me/${qrPhone}?text=${encodeURIComponent(qrPrefill)}`
                  )}`}
                  alt="WhatsApp Chat QR Code"
                  className="h-40 w-40 rounded-lg border border-black/[0.08] bg-white p-1"
                />
                <div className="mt-2 break-all text-center font-mono text-[10.5px] text-slate-600">
                  https://wa.me/{qrPhone}?text={encodeURIComponent(qrPrefill)}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {viewMode === "pipeline" ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {STAGES.map((stage) => {
            const stageLeads = displayedLeads.filter((l) => l.stage === stage);
            const theme = STAGE_THEME[stage];
            return (
              <div key={stage} className="glass-card overflow-hidden rounded-2xl">
                <div className={`h-1 w-full ${theme.bar}`} />
                <div className={`flex items-center justify-between px-3.5 py-2.5 ${theme.headerBg}`}>
                  <span className="text-[12.5px] font-semibold text-slate-900">{stage}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums ${theme.badge}`}
                  >
                    {stageLeads.length}
                  </span>
                </div>
                <div className="space-y-2 p-3">
                  {stageLeads.map((lead) => (
                    <div key={lead.id} className="rounded-xl border border-black/[0.06] bg-white/95 p-3 shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-[13px] font-medium text-slate-900">{lead.name}</div>
                        <button
                          type="button"
                          onClick={() => onDeleteLead(lead.id)}
                          aria-label={`Delete ${lead.name}`}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{lead.source}</div>
                      <div className="mt-1.5 text-[12px] text-slate-700">{lead.enquiry}</div>
                      <select
                        id={`lead-stage-${lead.id}`}
                        name={`leadStage-${lead.id}`}
                        aria-label={`Stage for ${lead.name}`}
                        value={lead.stage}
                        onChange={(e) => onUpdateStage(lead.id, e.target.value as PreviewLead["stage"])}
                        className="mt-2.5 h-7 w-full rounded-lg border border-black/[0.08] bg-slate-50 px-2 text-[11px] font-medium text-slate-700 outline-none"
                      >
                        {STAGES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                  {stageLeads.length === 0 && (
                    <div className="rounded-xl border border-dashed border-black/[0.08] py-6 text-center text-[11.5px] text-[var(--text-muted)]">
                      Empty
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === "table" ? (
        <div className="glass-card rounded-2xl p-5">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead className="border-b border-black/[0.06] text-[12px] font-medium text-[var(--text-muted)]">
                <tr>
                  <th className="pb-2.5">Contact</th>
                  <th className="pb-2.5">Source</th>
                  <th className="pb-2.5">Enquiry</th>
                  <th className="pb-2.5">Stage</th>
                  <th className="pb-2.5">Assigned</th>
                  <th className="pb-2.5 text-right">Privacy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05]">
                {displayedLeads.map((lead) => (
                  <tr key={lead.id}>
                    <td className="py-3 font-medium text-[var(--text-primary)]">{lead.name}</td>
                    <td className="py-3 text-[var(--text-secondary)]">{lead.source}</td>
                    <td className="py-3 text-[var(--text-secondary)]">{lead.enquiry}</td>
                    <td className="py-3">
                      <select
                        aria-label={`Change stage for ${lead.name}`}
                        value={lead.stage}
                        onChange={(e) => onUpdateStage(lead.id, e.target.value as PreviewLead["stage"])}
                        className="rounded-lg border border-indigo-200/80 bg-indigo-50 px-2 py-0.5 text-[11.5px] font-medium text-[var(--accent-indigo)] outline-none"
                      >
                        {STAGES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 text-[var(--text-secondary)]">{lead.assignedTo}</td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteLead(lead.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
