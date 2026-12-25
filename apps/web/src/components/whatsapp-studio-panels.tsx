"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Bold,
  CalendarClock,
  CheckCircle2,
  Code,
  Copy,
  FileText,
  Image as ImageIcon,
  Italic,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  Strikethrough,
  Trash2,
  Video,
} from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";

export interface StudioTemplateButton {
  type: "QUICK_REPLY" | "PHONE_NUMBER" | "URL" | "DYNAMIC_URL" | "VOICE_CALL" | "COPY_CODE";
  text: string;
  value?: string;
}

export interface StudioTemplateItem {
  id: string;
  name: string;
  category: "UTILITY" | "MARKETING";
  language: string;
  structure?: "STANDARD" | "CAROUSEL";
  headerType?: "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT" | "LOCATION";
  headerText?: string;
  bodyText: string;
  footerText?: string;
  buttons?: StudioTemplateButton[];
  status: string;
}

export interface StudioBroadcastItem {
  id: string;
  name: string;
  templateName: string;
  audienceLabel?: string;
  scheduledAt?: string | null;
  recipientsCount: number;
  sentCount: number;
  status: string;
  createdAt?: string;
}

interface WaMessageLog {
  id: string;
  recipient: string;
  sender: string;
  direction: "incoming" | "outgoing";
  triggeredVia: string;
  status: string;
  body: string;
  createdAt: string;
}

function WhatsAppPhonePreview({
  headerType = "NONE",
  headerText = "",
  bodyText,
  footerText = "",
  buttons = [],
  structure = "STANDARD",
}: {
  headerType?: string;
  headerText?: string;
  bodyText: string;
  footerText?: string;
  buttons?: StudioTemplateButton[];
  structure?: "STANDARD" | "CAROUSEL";
}) {
  const renderedBody = bodyText
    .replace(/\{\{1\}\}/g, "Priya")
    .replace(/\{\{2\}\}/g, "Tomorrow 11:00 AM")
    .replace(/\{\{3\}\}/g, "₹999");

  return (
    <div className="mx-auto w-full max-w-[310px] rounded-[28px] border-[6px] border-slate-900 bg-[#efeae2] shadow-lg overflow-hidden">
      <div className="flex items-center justify-between bg-[#075e54] px-4 py-2.5 text-white">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-400/20 text-[11px] font-bold">
            WA
          </div>
          <div>
            <div className="text-[12px] font-semibold leading-tight">Your Business</div>
            <div className="text-[10px] text-emerald-100">Official WhatsApp</div>
          </div>
        </div>
        <Smartphone className="h-3.5 w-3.5 opacity-75" />
      </div>

      <div className="min-h-[260px] space-y-2 p-3">
        <div className="rounded-xl rounded-tl-none bg-white p-2.5 shadow-sm">
          {headerType === "TEXT" && headerText && (
            <div className="mb-1.5 text-[12px] font-bold text-slate-900">{headerText}</div>
          )}
          {["IMAGE", "VIDEO", "DOCUMENT", "LOCATION"].includes(headerType) && (
            <div className="mb-2 flex h-24 items-center justify-center gap-1.5 rounded-lg bg-slate-100 text-[11px] font-medium text-slate-500">
              {headerType === "IMAGE" && <ImageIcon className="h-4 w-4" />}
              {headerType === "VIDEO" && <Video className="h-4 w-4" />}
              {headerType === "DOCUMENT" && <FileText className="h-4 w-4" />}
              {headerType === "LOCATION" && <MapPin className="h-4 w-4" />}
              <span>{headerType} HEADER</span>
            </div>
          )}

          {structure === "CAROUSEL" && (
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
              {[1, 2].map((card) => (
                <div
                  key={card}
                  className="min-w-[125px] rounded-lg border border-slate-200 bg-slate-50 p-2 text-[10.5px]"
                >
                  <div className="mb-1 flex h-12 items-center justify-center rounded bg-slate-200 text-[10px] text-slate-500">
                    Card {card} Media
                  </div>
                  <div className="font-semibold text-slate-800">Featured Item #{card}</div>
                </div>
              ))}
            </div>
          )}

          <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-slate-800">
            {renderedBody || "Your WhatsApp template message preview appears here..."}
          </p>

          {footerText && (
            <p className="mt-1.5 text-[10.5px] text-slate-400">{footerText}</p>
          )}
          <div className="mt-1 text-right text-[9.5px] text-slate-400">10:32 AM</div>
        </div>

        {buttons.length > 0 && (
          <div className="space-y-1">
            {buttons.map((b, idx) => (
              <div
                key={`${b.type}-${idx}`}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-white py-1.5 text-[11.5px] font-medium text-[#027eb5] shadow-sm"
              >
                {b.type === "PHONE_NUMBER" || b.type === "VOICE_CALL" ? (
                  <Phone className="h-3 w-3" />
                ) : b.type === "COPY_CODE" ? (
                  <Copy className="h-3 w-3" />
                ) : null}
                <span>{b.text || b.type}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function TemplateStudioPanel({
  templates,
  onReload,
  onUseForBroadcast,
  onNotice,
}: {
  templates: StudioTemplateItem[];
  onReload: () => Promise<void>;
  onUseForBroadcast: (templateName: string) => void;
  onNotice: (msg: string) => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [search, setSearch] = useState("");

  // 5-Step fields
  const [name, setName] = useState("appointment_reminder");
  const [category, setCategory] = useState<"UTILITY" | "MARKETING">("UTILITY");
  const [language, setLanguage] = useState("en_US");
  const [structure, setStructure] = useState<"STANDARD" | "CAROUSEL">("STANDARD");
  const [headerType, setHeaderType] = useState<
    "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT" | "LOCATION"
  >("NONE");
  const [headerText, setHeaderText] = useState("");
  const [bodyText, setBodyText] = useState(
    "Hi {{1}}, your appointment is confirmed for {{2}}. Reply if you need to reschedule."
  );
  const [footerText, setFooterText] = useState("Reply STOP to opt out");
  const [buttons, setButtons] = useState<StudioTemplateButton[]>([]);

  const detectedVars = useMemo(() => {
    const matches = bodyText.match(/\{\{\d+\}\}/g) ?? [];
    return Array.from(new Set(matches));
  }, [bodyText]);

  const kpis = useMemo(() => {
    const total = templates.length;
    const approved = templates.filter((t) => t.status.toUpperCase() === "APPROVED").length;
    const pending = templates.filter((t) => t.status.toUpperCase().includes("PENDING")).length;
    const attention = templates.filter((t) =>
      ["REJECTED", "PAUSED", "DISABLED"].some((s) => t.status.toUpperCase().includes(s))
    ).length;
    return { total, approved, pending, attention };
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) => t.name.toLowerCase().includes(q) || t.bodyText.toLowerCase().includes(q)
    );
  }, [templates, search]);

  function insertFormatting(wrap: string) {
    setBodyText((prev) => `${prev}${prev.endsWith(" ") || !prev ? "" : " "}${wrap}text${wrap}`);
  }

  function insertVariable() {
    const nextIdx = detectedVars.length + 1;
    setBodyText((prev) => `${prev}${prev.endsWith(" ") || !prev ? "" : " "}{{${nextIdx}}}`);
  }

  function addButton(type: StudioTemplateButton["type"]) {
    if (buttons.length >= 3) {
      onNotice("WhatsApp supports up to 3 buttons per template in quick studio.");
      return;
    }
    const defaults: Record<StudioTemplateButton["type"], StudioTemplateButton> = {
      QUICK_REPLY: { type: "QUICK_REPLY", text: "Confirm Slot" },
      PHONE_NUMBER: { type: "PHONE_NUMBER", text: "Call Clinic", value: "+919848012345" },
      URL: { type: "URL", text: "View Details", value: "https://social.aispace.co.in" },
      DYNAMIC_URL: { type: "DYNAMIC_URL", text: "Track Order", value: "https://social.aispace.co.in/o/{{1}}" },
      VOICE_CALL: { type: "VOICE_CALL", text: "WhatsApp Call" },
      COPY_CODE: { type: "COPY_CODE", text: "Copy Offer Code", value: "SAVE20" },
    };
    setButtons((prev) => [...prev, defaults[type]]);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const user = getFirebaseAuth()?.currentUser;
    if (!user) {
      onNotice("Sign in first to create WhatsApp templates.");
      return;
    }
    setSaving(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/whatsapp/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name,
          category,
          language,
          structure,
          headerType,
          headerText,
          bodyText,
          footerText,
          buttons,
        }),
      });
      const data = (await res.json()) as { submittedToMeta?: boolean; error?: string };
      if (!res.ok) {
        onNotice(data.error || "Could not create template.");
        return;
      }
      onNotice(
        data.submittedToMeta
          ? "Template submitted to Meta WABA for approval."
          : "Template saved as draft in Firestore (connect WABA ID + Token to submit to Meta)."
      );
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-black/[0.08] bg-white p-3.5">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">Total Templates</div>
          <div className="mt-1 text-xl font-bold text-[var(--text-primary)]">{kpis.total}</div>
        </div>
        <div className="rounded-xl border border-black/[0.08] bg-white p-3.5">
          <div className="text-[11px] font-medium text-emerald-700">Approved</div>
          <div className="mt-1 text-xl font-bold text-emerald-700">{kpis.approved}</div>
        </div>
        <div className="rounded-xl border border-black/[0.08] bg-white p-3.5">
          <div className="text-[11px] font-medium text-amber-700">Pending Review</div>
          <div className="mt-1 text-xl font-bold text-amber-700">{kpis.pending}</div>
        </div>
        <div className="rounded-xl border border-black/[0.08] bg-white p-3.5">
          <div className="text-[11px] font-medium text-rose-700">Needs Attention</div>
          <div className="mt-1 text-xl font-bold text-rose-700">{kpis.attention}</div>
        </div>
      </div>

      {/* 5-Step Builder + Live Phone Preview */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-black/[0.08] bg-white p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                5-Step WhatsApp Template Builder
              </h3>
              <p className="text-[12px] text-[var(--text-muted)]">
                Build Standard or Carousel templates with live smartphone preview.
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              {([
                [1, "01 Identity"],
                [2, "02 Structure"],
                [3, "03 Header"],
                [4, "04 Body"],
                [5, "05 Buttons"],
              ] as const).map(([s, label]) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStep(s)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                    step === s
                      ? "bg-[#2563eb] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {step === 1 && (
            <div className="space-y-3 pt-1">
              <div>
                <label className="mb-1 block text-[12px] font-medium">
                  Template Name (lowercase & underscores)
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 font-mono text-[12.5px] outline-none focus:border-[#2563eb]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as "UTILITY" | "MARKETING")}
                    className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12.5px]"
                  >
                    <option value="UTILITY">UTILITY (1 credit)</option>
                    <option value="MARKETING">MARKETING (2 credits)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12.5px]"
                  >
                    <option value="en_US">English (en_US)</option>
                    <option value="te">Telugu (te)</option>
                    <option value="hi">Hindi (hi)</option>
                    <option value="ta">Tamil (ta)</option>
                    <option value="kn">Kannada (kn)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              {(["STANDARD", "CAROUSEL"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setStructure(mode)}
                  className={`rounded-xl border p-4 text-left transition ${
                    structure === mode
                      ? "border-[#2563eb] bg-blue-50/50"
                      : "border-black/[0.08] hover:bg-slate-50"
                  }`}
                >
                  <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {mode === "STANDARD" ? "Standard Message" : "Carousel Slider"}
                  </div>
                  <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">
                    {mode === "STANDARD"
                      ? "Single rich message with header, body, footer & action buttons."
                      : "Horizontal swipeable product/offer cards inside WhatsApp."}
                  </p>
                </button>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap gap-2">
                {(["NONE", "TEXT", "IMAGE", "VIDEO", "DOCUMENT", "LOCATION"] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHeaderType(h)}
                    className={`rounded-lg border px-3 py-1.5 text-[12px] font-medium ${
                      headerType === h
                        ? "border-[#2563eb] bg-blue-50 text-[#2563eb]"
                        : "border-black/[0.1] text-slate-600"
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>
              {headerType === "TEXT" && (
                <input
                  value={headerText}
                  onChange={(e) => setHeaderText(e.target.value)}
                  placeholder="Optional header headline (max 60 chars)"
                  maxLength={60}
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[12.5px] outline-none focus:border-[#2563eb]"
                />
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => insertFormatting("*")}
                    title="Bold"
                    className="rounded border border-black/[0.1] p-1.5 hover:bg-slate-50"
                  >
                    <Bold className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting("_")}
                    title="Italic"
                    className="rounded border border-black/[0.1] p-1.5 hover:bg-slate-50"
                  >
                    <Italic className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting("~")}
                    title="Strikethrough"
                    className="rounded border border-black/[0.1] p-1.5 hover:bg-slate-50"
                  >
                    <Strikethrough className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting("```")}
                    title="Monospace"
                    className="rounded border border-black/[0.1] p-1.5 hover:bg-slate-50"
                  >
                    <Code className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={insertVariable}
                    className="ml-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-medium text-[#2563eb] hover:bg-blue-100"
                  >
                    + Add Variable
                  </button>
                </div>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {bodyText.length} / 1024
                </span>
              </div>
              <textarea
                rows={4}
                maxLength={1024}
                required
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                className="w-full rounded-lg border border-black/[0.1] p-3 text-[12.5px] outline-none focus:border-[#2563eb]"
              />
              {detectedVars.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                  <span>Detected variables:</span>
                  {detectedVars.map((v) => (
                    <span
                      key={v}
                      className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px]"
                    >
                      {v}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3 pt-1">
              <div>
                <label className="mb-1 block text-[12px] font-medium">Footer Text (optional)</label>
                <input
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  maxLength={60}
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[12.5px] outline-none focus:border-[#2563eb]"
                />
              </div>
              <div>
                <div className="mb-1.5 text-[12px] font-medium">Interactive Buttons (up to 3)</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["QUICK_REPLY", "+ Quick Reply"],
                      ["PHONE_NUMBER", "+ Phone Number"],
                      ["URL", "+ Website URL"],
                      ["DYNAMIC_URL", "+ Dynamic URL"],
                      ["VOICE_CALL", "+ WhatsApp Call"],
                      ["COPY_CODE", "+ Copy Code"],
                    ] as const
                  ).map(([type, label]) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => addButton(type)}
                      className="rounded-md border border-black/[0.1] px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {buttons.length > 0 && (
                <div className="space-y-2">
                  {buttons.map((b, i) => (
                    <div key={`${b.type}-${i}`} className="flex items-center gap-2">
                      <input
                        value={b.text}
                        onChange={(e) =>
                          setButtons((prev) =>
                            prev.map((x, idx) => (idx === i ? { ...x, text: e.target.value } : x))
                          )
                        }
                        placeholder="Button label"
                        className="h-8 flex-1 rounded border border-black/[0.1] px-2.5 text-[12px]"
                      />
                      {b.type !== "QUICK_REPLY" && b.type !== "VOICE_CALL" && (
                        <input
                          value={b.value || ""}
                          onChange={(e) =>
                            setButtons((prev) =>
                              prev.map((x, idx) => (idx === i ? { ...x, value: e.target.value } : x))
                            )
                          }
                          placeholder="Phone / URL / Code"
                          className="h-8 flex-1 rounded border border-black/[0.1] px-2.5 font-mono text-[11.5px]"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setButtons((prev) => prev.filter((_, idx) => idx !== i))}
                        className="rounded p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-black/[0.06] pt-3">
            <div className="flex gap-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5)}
                  className="h-9 rounded-lg border border-black/[0.1] px-3 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  Back
                </button>
              )}
              {step < 5 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5)}
                  className="h-9 rounded-lg border border-[#2563eb] px-3 text-[12.5px] font-medium text-[#2563eb] hover:bg-blue-50"
                >
                  Next Step
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{saving ? "Submitting…" : "Submit Template to Meta"}</span>
            </button>
          </div>
        </form>

        <div className="rounded-xl border border-black/[0.08] bg-white p-4">
          <div className="mb-3 text-center text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Live Smartphone Preview
          </div>
          <WhatsAppPhonePreview
            headerType={headerType}
            headerText={headerText}
            bodyText={bodyText}
            footerText={footerText}
            buttons={buttons}
            structure={structure}
          />
        </div>
      </div>

      {/* Template Library */}
      <div className="rounded-xl border border-black/[0.08] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            Message Templates ({filteredTemplates.length})
          </h3>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search templates..."
                className="h-8 rounded-lg border border-black/[0.1] pl-8 pr-3 text-[12px] outline-none focus:border-[#2563eb]"
              />
            </div>
            <button
              type="button"
              disabled={syncing}
              onClick={async () => {
                setSyncing(true);
                await onReload();
                setSyncing(false);
                onNotice("Synced templates with Meta WABA.");
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/[0.1] px-3 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
              <span>Sync Templates</span>
            </button>
          </div>
        </div>
        {filteredTemplates.length === 0 ? (
          <p className="mt-4 text-[12.5px] text-[var(--text-muted)]">
            No templates loaded yet. Build one above or connect your WABA ID + Token in Setup.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-black/[0.06]">
            {filteredTemplates.map((t) => (
              <div key={t.id} className="flex items-start justify-between gap-3 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[13px] font-semibold text-[var(--text-primary)]">
                      {t.name}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-700">
                      {t.category} · {t.language}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-[var(--text-secondary)]">{t.bodyText}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      t.status === "APPROVED"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {t.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUseForBroadcast(t.name)}
                    className="rounded-md border border-black/[0.1] px-2.5 py-1 text-[11.5px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Use
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function CampaignStudioPanel({
  templates,
  broadcasts,
  selectedTemplate,
  onSelectTemplate,
  onReload,
  onNotice,
}: {
  templates: StudioTemplateItem[];
  broadcasts: StudioBroadcastItem[];
  selectedTemplate: string;
  onSelectTemplate: (name: string) => void;
  onReload: () => Promise<void>;
  onNotice: (msg: string) => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState("");
  const [audienceSource, setAudienceSource] = useState<"csv" | "leads">("csv");
  const [audienceFilter, setAudienceFilter] = useState("");
  const [recipientsCsv, setRecipientsCsv] = useState("");
  const [scheduleMode, setScheduleMode] = useState<"now" | "later">("now");
  const [scheduledAt, setScheduledAt] = useState("");
  const [saving, setSaving] = useState(false);

  const activeTpl = templates.find((t) => t.name === selectedTemplate);

  async function handleLaunch(e: FormEvent) {
    e.preventDefault();
    const user = getFirebaseAuth()?.currentUser;
    if (!user) {
      onNotice("Sign in first to send or schedule broadcasts.");
      return;
    }
    setSaving(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/whatsapp/broadcasts", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name,
          templateName: selectedTemplate,
          languageCode: activeTpl?.language || "en_US",
          audienceSource,
          audienceFilter,
          recipientsCsv,
          scheduledAt: scheduleMode === "later" && scheduledAt ? scheduledAt : null,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        broadcast?: { status?: string; sentCount?: number };
      };
      if (!res.ok) {
        onNotice(data.error || "Failed to create campaign.");
        return;
      }
      onNotice(
        data.broadcast?.status === "scheduled"
          ? "Campaign scheduled successfully."
          : data.broadcast?.status === "permission_required"
            ? "Campaign saved — connect WhatsApp Cloud API token in Setup to deliver live."
            : `Campaign sent to ${data.broadcast?.sentCount ?? 0} contact(s).`
      );
      setName("");
      setRecipientsCsv("");
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <form
          onSubmit={handleLaunch}
          className="space-y-4 rounded-xl border border-black/[0.08] bg-white p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                3-Step WhatsApp Campaign Studio
              </h3>
              <p className="text-[12px] text-[var(--text-muted)]">
                Choose template, target CSV or CRM Leads, and send now or schedule.
              </p>
            </div>
            <div className="flex gap-1">
              {([
                [1, "01 Template"],
                [2, "02 Audience"],
                [3, "03 Schedule"],
              ] as const).map(([s, label]) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStep(s)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                    step === s
                      ? "bg-[#2563eb] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {step === 1 && (
            <div className="space-y-3 pt-1">
              <div>
                <label className="mb-1 block text-[12px] font-medium">Campaign Title</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Festive Offer Broadcast"
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium">Approved Template Name</label>
                <div className="flex gap-2">
                  <input
                    required
                    value={selectedTemplate}
                    onChange={(e) => onSelectTemplate(e.target.value)}
                    className="h-9 flex-1 rounded-lg border border-black/[0.1] px-3 font-mono text-[12.5px] outline-none focus:border-[#2563eb]"
                  />
                  {templates.length > 0 && (
                    <select
                      value={selectedTemplate}
                      onChange={(e) => onSelectTemplate(e.target.value)}
                      className="h-9 rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12px]"
                    >
                      <option value="">Pick template…</option>
                      {templates.map((t) => (
                        <option key={t.id} value={t.name}>
                          {t.name} ({t.language})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setAudienceSource("csv")}
                  className={`rounded-lg border p-3 text-left text-[12px] ${
                    audienceSource === "csv"
                      ? "border-[#2563eb] bg-blue-50/50 font-semibold text-[#2563eb]"
                      : "border-black/[0.08] text-slate-700"
                  }`}
                >
                  Paste Phone Numbers / CSV
                </button>
                <button
                  type="button"
                  onClick={() => setAudienceSource("leads")}
                  className={`rounded-lg border p-3 text-left text-[12px] ${
                    audienceSource === "leads"
                      ? "border-[#2563eb] bg-blue-50/50 font-semibold text-[#2563eb]"
                      : "border-black/[0.08] text-slate-700"
                  }`}
                >
                  CRM Leads (by Tag / Stage)
                </button>
              </div>
              {audienceSource === "leads" ? (
                <input
                  value={audienceFilter}
                  onChange={(e) => setAudienceFilter(e.target.value)}
                  placeholder="Optional tag/group/stage filter (leave blank for all opted-in leads)"
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[12.5px] outline-none focus:border-[#2563eb]"
                />
              ) : (
                <textarea
                  rows={4}
                  value={recipientsCsv}
                  onChange={(e) => setRecipientsCsv(e.target.value)}
                  placeholder={"+919848012345, Priya\n+919848067890, Rahul"}
                  className="w-full rounded-lg border border-black/[0.1] p-3 font-mono text-[12px] outline-none focus:border-[#2563eb]"
                />
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setScheduleMode("now")}
                  className={`flex items-center gap-2 rounded-lg border p-3 text-[12.5px] font-medium ${
                    scheduleMode === "now"
                      ? "border-[#2563eb] bg-blue-50/50 text-[#2563eb]"
                      : "border-black/[0.08] text-slate-700"
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send Immediately</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleMode("later")}
                  className={`flex items-center gap-2 rounded-lg border p-3 text-[12.5px] font-medium ${
                    scheduleMode === "later"
                      ? "border-[#2563eb] bg-blue-50/50 text-[#2563eb]"
                      : "border-black/[0.08] text-slate-700"
                  }`}
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  <span>Schedule Date & Time</span>
                </button>
              </div>
              {scheduleMode === "later" && (
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[12.5px] outline-none focus:border-[#2563eb]"
                />
              )}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-black/[0.06] pt-3">
            <div className="flex gap-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
                  className="h-9 rounded-lg border border-black/[0.1] px-3 text-[12.5px] font-medium text-slate-700"
                >
                  Back
                </button>
              )}
              {step < 3 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
                  className="h-9 rounded-lg border border-[#2563eb] px-3 text-[12.5px] font-medium text-[#2563eb]"
                >
                  Next Step
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-60"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {saving
                  ? "Processing…"
                  : scheduleMode === "later"
                    ? "Schedule Campaign"
                    : "Launch Broadcast"}
              </span>
            </button>
          </div>
        </form>

        <div className="rounded-xl border border-black/[0.08] bg-white p-4">
          <div className="mb-3 text-center text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Campaign Preview
          </div>
          <WhatsAppPhonePreview
            headerType={activeTpl?.headerType || "NONE"}
            headerText={activeTpl?.headerText || ""}
            bodyText={
              activeTpl?.bodyText ||
              `Template "${selectedTemplate || "hello_world"}" will be delivered to selected recipients.`
            }
            footerText={activeTpl?.footerText || ""}
            buttons={activeTpl?.buttons || []}
          />
        </div>
      </div>

      {/* Broadcast History */}
      <div className="rounded-xl border border-black/[0.08] bg-white p-5">
        <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
          Campaign History ({broadcasts.length})
        </h3>
        {broadcasts.length === 0 ? (
          <p className="mt-4 text-[12.5px] text-[var(--text-muted)]">
            No campaigns sent yet. Use the 3-step studio above to launch or schedule one.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-black/[0.06] text-[11px] uppercase text-[var(--text-muted)]">
                  <th className="pb-2">Campaign</th>
                  <th className="pb-2">Template</th>
                  <th className="pb-2">Audience</th>
                  <th className="pb-2">Timing</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06]">
                {broadcasts.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 font-semibold text-[var(--text-primary)]">{b.name}</td>
                    <td className="py-2.5 font-mono text-[11.5px]">{b.templateName}</td>
                    <td className="py-2.5 text-[var(--text-secondary)]">
                      {b.audienceLabel || "CSV"} ({b.recipientsCount})
                    </td>
                    <td className="py-2.5 text-[11.5px] text-[var(--text-muted)]">
                      {b.scheduledAt ? `Scheduled: ${b.scheduledAt}` : "Immediate"}
                    </td>
                    <td className="py-2.5">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                        {b.status === "permission_required" ? "Saved (needs API token)" : b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function MessageLogsPanel() {
  const [logs, setLogs] = useState<WaMessageLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [direction, setDirection] = useState("all");
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");

  const loadLogs = useCallback(async () => {
    const user = getFirebaseAuth()?.currentUser;
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const params = new URLSearchParams({ direction, status, q });
      const res = await fetch(`/api/whatsapp/logs?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { logs: WaMessageLog[] };
        setLogs(data.logs ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [direction, status, q]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="rounded-xl border border-black/[0.08] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            WhatsApp Message Logs
          </h3>
          <p className="text-[12px] text-[var(--text-muted)]">
            Audit trail of incoming customer messages, AI replies, and broadcast deliveries.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={direction}
            onChange={(e) => setDirection(e.target.value)}
            className="h-8 rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12px]"
          >
            <option value="all">All Directions</option>
            <option value="incoming">Incoming</option>
            <option value="outgoing">Outgoing</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-8 rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12px]"
          >
            <option value="all">All Statuses</option>
            <option value="sent">Sent</option>
            <option value="delivered">Delivered</option>
            <option value="read">Read</option>
            <option value="failed">Failed</option>
            <option value="received">Received</option>
          </select>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search phone or message..."
            className="h-8 rounded-lg border border-black/[0.1] px-2.5 text-[12px] outline-none focus:border-[#2563eb]"
          />
          <button
            type="button"
            onClick={() => void loadLogs()}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-black/[0.1] px-2.5 text-[12px] font-medium hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {logs.length === 0 ? (
        <p className="mt-5 text-[12.5px] text-[var(--text-muted)]">
          {loading
            ? "Loading message logs…"
            : "No WhatsApp message logs match your filters yet."}
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-[12px]">
            <thead>
              <tr className="border-b border-black/[0.06] text-[11px] uppercase text-[var(--text-muted)]">
                <th className="pb-2">Recipient</th>
                <th className="pb-2">From</th>
                <th className="pb-2">Direction</th>
                <th className="pb-2">Triggered Via</th>
                <th className="pb-2">Message</th>
                <th className="pb-2">Status</th>
                <th className="pb-2">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2 font-mono">{log.recipient}</td>
                  <td className="py-2 font-mono text-[var(--text-secondary)]">{log.sender}</td>
                  <td className="py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ${
                        log.direction === "incoming"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {log.direction}
                    </span>
                  </td>
                  <td className="py-2 text-[var(--text-secondary)]">{log.triggeredVia}</td>
                  <td className="max-w-[260px] truncate py-2 text-[var(--text-primary)]">
                    {log.body}
                  </td>
                  <td className="py-2 font-medium">{log.status}</td>
                  <td className="py-2 text-[11px] text-[var(--text-muted)]">
                    {log.createdAt.slice(0, 19).replace("T", " ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
