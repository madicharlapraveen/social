"use client";

import { useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import type { PreviewLead } from "@/lib/preview-data";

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
  const [viewMode, setViewMode] = useState<"pipeline" | "table">("pipeline");
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [source, setSource] = useState("Instagram comment");
  const [enquiry, setEnquiry] = useState("");

  function handleExportCsv() {
    const header = "Name,Source,Enquiry,Stage,AssignedTo";
    const rows = leads.map((l) =>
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

  function handleCreate() {
    if (!name.trim() || !enquiry.trim()) return;
    onAddLead({
      id: `lead-${Date.now()}`,
      name: name.trim(),
      source: source.trim() || "Direct enquiry",
      enquiry: enquiry.trim(),
      stage: "New",
      assignedTo: "Unassigned",
    });
    setName("");
    setEnquiry("");
    setShowAdd(false);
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
          </div>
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

      {viewMode === "pipeline" ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {STAGES.map((stage) => {
            const stageLeads = leads.filter((l) => l.stage === stage);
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
      ) : (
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
                {leads.map((lead) => (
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
      )}
    </div>
  );
}
