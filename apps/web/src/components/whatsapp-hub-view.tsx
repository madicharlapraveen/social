"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  KeyRound,
  Megaphone,
  MessageCircle,
  Plus,
  ScrollText,
  Smartphone,
  Sparkles,
  Trash2,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";
import {
  CampaignStudioPanel,
  MessageLogsPanel,
  TemplateStudioPanel,
} from "@/components/whatsapp-studio-panels";

type WaTab = "setup" | "broadcasts" | "templates" | "quick_replies" | "logs";
type ConnectionMode = "coexistence" | "cloud_api";
type SafetyMode = "controlled_auto" | "approval_required" | "suggest_only";

interface TemplateItem {
  id: string;
  name: string;
  category: "UTILITY" | "MARKETING";
  language: string;
  bodyText: string;
  status: string;
}

interface BroadcastItem {
  id: string;
  name: string;
  templateName: string;
  recipientsCount: number;
  sentCount: number;
  status: string;
}

interface QuickReplyItem {
  id: string;
  shortcut: string;
  title: string;
  content: string;
}

interface ConnectResponse {
  webhookUrl: string;
  encryptionReady: boolean;
  coexistence: {
    configured: boolean;
    missingKeys: string[];
    embeddedSignupUrl: string | null;
  };
  config: {
    connected: boolean;
    connectionType: ConnectionMode;
    phoneNumberId: string;
    wabaId: string;
    displayPhone: string;
    tokenLast4: string;
    automation: {
      aiAutoReply: boolean;
      coexistencePhonePause: boolean;
      autoCreateLead: boolean;
      defaultMode: SafetyMode;
      welcomeReply: string;
      operatingHoursEnabled?: boolean;
      operatingStart?: string;
      operatingEnd?: string;
      fallbackMessage?: string;
      aiEngine?: "gemini" | "openai" | "flowise";
      flowiseUrl?: string;
    };
  } | null;
}

export function WhatsAppHubView() {
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>("coexistence");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [wabaId, setWabaId] = useState("");
  const [displayPhone, setDisplayPhone] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [savedTokenLast4, setSavedTokenLast4] = useState("");

  // Automation settings saved in the SAME single setup
  const [aiAutoReply, setAiAutoReply] = useState(true);
  const [coexistencePhonePause, setCoexistencePhonePause] = useState(true);
  const [autoCreateLead, setAutoCreateLead] = useState(true);
  const [defaultMode, setDefaultMode] = useState<SafetyMode>("approval_required");
  const [welcomeReply, setWelcomeReply] = useState(
    "Hi! Thanks for messaging us on WhatsApp. Share your question or service needed and our team will reply shortly."
  );
  const [operatingHoursEnabled, setOperatingHoursEnabled] = useState(false);
  const [operatingStart, setOperatingStart] = useState("09:00");
  const [operatingEnd, setOperatingEnd] = useState("21:00");
  const [fallbackMessage, setFallbackMessage] = useState(
    "Thanks for reaching out! A team member will follow up with you shortly."
  );
  const [aiEngine, setAiEngine] = useState<"gemini" | "openai" | "flowise">("gemini");
  const [flowiseUrl, setFlowiseUrl] = useState("");

  const [webhookUrl, setWebhookUrl] = useState("http://localhost:3000/api/whatsapp/webhook");
  const [embeddedSignupUrl, setEmbeddedSignupUrl] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [waTab, setWaTab] = useState<WaTab>("setup");

  // Broadcasts state (wacrm-main)
  const [broadcasts, setBroadcasts] = useState<BroadcastItem[]>([]);
  const [bcTemplate, setBcTemplate] = useState("hello_world");

  // Templates state
  const [templates, setTemplates] = useState<TemplateItem[]>([]);

  // Quick Replies state (wacrm-main)
  const [quickReplies, setQuickReplies] = useState<QuickReplyItem[]>([]);
  const [qrShortcut, setQrShortcut] = useState("/timings");
  const [qrTitle, setQrTitle] = useState("");
  const [qrContent, setQrContent] = useState("");

  const loadConfig = useCallback(async () => {
    try {
      const user = getFirebaseAuth()?.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch("/api/whatsapp/connect", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as ConnectResponse;
      if (data.webhookUrl) setWebhookUrl(data.webhookUrl);
      setEmbeddedSignupUrl(data.coexistence?.embeddedSignupUrl ?? null);
      if (data.config) {
        setConnected(data.config.connected);
        setConnectionMode(data.config.connectionType);
        setPhoneNumberId(data.config.phoneNumberId);
        setWabaId(data.config.wabaId);
        setDisplayPhone(data.config.displayPhone);
        setSavedTokenLast4(data.config.tokenLast4);
        setAiAutoReply(data.config.automation.aiAutoReply);
        setCoexistencePhonePause(data.config.automation.coexistencePhonePause);
        setAutoCreateLead(data.config.automation.autoCreateLead);
        setDefaultMode(data.config.automation.defaultMode);
        setWelcomeReply(data.config.automation.welcomeReply);
        if (typeof data.config.automation.operatingHoursEnabled === "boolean") {
          setOperatingHoursEnabled(data.config.automation.operatingHoursEnabled);
        }
        if (data.config.automation.operatingStart) {
          setOperatingStart(data.config.automation.operatingStart);
        }
        if (data.config.automation.operatingEnd) {
          setOperatingEnd(data.config.automation.operatingEnd);
        }
        if (data.config.automation.fallbackMessage) {
          setFallbackMessage(data.config.automation.fallbackMessage);
        }
        if (data.config.automation.aiEngine) {
          setAiEngine(data.config.automation.aiEngine);
        }
        if (typeof data.config.automation.flowiseUrl === "string") {
          setFlowiseUrl(data.config.automation.flowiseUrl);
        }
      }
    } catch {
      // Keep page interactive even if offline
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const loadCrmExtras = useCallback(async () => {
    try {
      const user = getFirebaseAuth()?.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const headers = { Authorization: `Bearer ${token}` };
      const [bRes, qRes, tRes] = await Promise.all([
        fetch("/api/whatsapp/broadcasts", { headers }),
        fetch("/api/whatsapp/quick-replies", { headers }),
        fetch("/api/whatsapp/templates", { headers }),
      ]);
      if (bRes.ok) {
        const bData = (await bRes.json()) as { broadcasts?: BroadcastItem[] };
        if (bData.broadcasts) setBroadcasts(bData.broadcasts);
      }
      if (qRes.ok) {
        const qData = (await qRes.json()) as { quickReplies?: QuickReplyItem[] };
        if (qData.quickReplies) setQuickReplies(qData.quickReplies);
      }
      if (tRes.ok) {
        const tData = (await tRes.json()) as { templates?: TemplateItem[] };
        if (tData.templates) setTemplates(tData.templates);
      }
    } catch {
      // Keep UI functional offline
    }
  }, []);

  useEffect(() => {
    void loadCrmExtras();
  }, [loadCrmExtras]);

  async function handleAddQuickReply(e: FormEvent) {
    e.preventDefault();
    const user = getFirebaseAuth()?.currentUser;
    if (!user) {
      setNotice("Sign in to save quick replies.");
      return;
    }
    setSaving(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/whatsapp/quick-replies", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ shortcut: qrShortcut, title: qrTitle, content: qrContent }),
      });
      const data = (await res.json()) as { quickReply?: QuickReplyItem; error?: string };
      if (!res.ok) {
        setNotice(data.error || "Could not save quick reply.");
        return;
      }
      if (data.quickReply) {
        setQuickReplies((prev) => [data.quickReply!, ...prev]);
        setQrTitle("");
        setQrContent("");
        setNotice(`Saved quick reply ${data.quickReply.shortcut}.`);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAll(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);

    try {
      const user = getFirebaseAuth()?.currentUser;
      if (!user) {
        setNotice("Sign in first so your WhatsApp credentials and automation rules save to your workspace.");
        return;
      }
      const token = await user.getIdToken();
      const res = await fetch("/api/whatsapp/connect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          connectionType: connectionMode,
          phoneNumberId,
          wabaId,
          displayPhone,
          accessToken,
          automation: {
            aiAutoReply,
            coexistencePhonePause,
            autoCreateLead,
            defaultMode,
            welcomeReply,
            operatingHoursEnabled,
            operatingStart,
            operatingEnd,
            fallbackMessage,
            aiEngine,
            flowiseUrl,
          },
        }),
      });
      const data = (await res.json()) as {
        saved?: boolean;
        connected?: boolean;
        tokenLast4?: string;
        error?: string;
      };
      if (!res.ok) {
        setNotice(data.error || "Could not save WhatsApp setup.");
        return;
      }
      setConnected(Boolean(data.connected));
      if (data.tokenLast4) {
        setSavedTokenLast4(data.tokenLast4);
        setAccessToken("");
      }
      setNotice("Saved WhatsApp connection and automation settings together.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect() {
    const user = getFirebaseAuth()?.currentUser;
    if (!user) return;
    setSaving(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/whatsapp/connect", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setConnected(false);
        setSavedTokenLast4("");
        setNotice("Disconnected WhatsApp from this workspace.");
      }
    } finally {
      setSaving(false);
    }
  }

  function handleCopyWebhook() {
    void navigator.clipboard.writeText(webhookUrl);
    setNotice("Copied webhook URL to clipboard.");
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <MessageCircle className="h-4.5 w-4.5" strokeWidth={1.85} />
            </div>
            <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
              WhatsApp Setup & Automation
            </h2>
          </div>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Connect your client&apos;s WhatsApp API or mobile app (Coexistence) and configure AI auto-replies in one single setup.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium ${
            connected
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-black/[0.08] bg-white text-[var(--text-secondary)]"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-500" : "bg-slate-400"}`}
          />
          {connected ? "WhatsApp connected" : "Not connected yet"}
        </span>
      </div>

      {/* Underline Tabs: Setup & Automation | Broadcasts | Quick Replies */}
      <div className="flex flex-wrap items-center gap-6 border-b border-black/[0.08]">
        {[
          { id: "setup" as const, label: "Setup & Automation", icon: Workflow },
          { id: "broadcasts" as const, label: "Broadcasts", icon: Megaphone },
          { id: "templates" as const, label: "Templates", icon: FileText },
          { id: "quick_replies" as const, label: "Quick Replies", icon: Zap },
          { id: "logs" as const, label: "Message Logs", icon: ScrollText },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = waTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setWaTab(tab.id)}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 pb-3 text-[13px] font-medium transition-colors ${
                active
                  ? "border-[#2563eb] text-[#2563eb]"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {connected && waTab === "setup" && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/75 px-5 py-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-[14px] font-semibold text-emerald-950">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>
                {displayPhone || phoneNumberId || "WhatsApp Business"} ·{" "}
                {connectionMode === "coexistence" ? "Coexistence (Phone + AI)" : "Cloud API"}
              </span>
            </div>
            <p className="text-[12px] text-emerald-800">
              {connectionMode === "coexistence"
                ? "Phone app & AI are synced via smb_message_echoes. Open your WhatsApp Business mobile app at least once every 14 days."
                : "Cloud API active. Incoming messages sync to Inbox and trigger your enabled AI rules."}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleDisconnect()}
            className="rounded-lg border border-red-200 bg-white px-3.5 py-1.5 text-[12px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
          >
            Disconnect
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/85 px-4 py-2.5 text-[12.5px] font-medium text-blue-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {waTab === "setup" && (
        <div className="mb-4 rounded-xl border border-black/[0.08] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
              <span className="font-semibold text-[var(--text-primary)]">
                Cloud API Health & Checklist:
              </span>
              {[
                { label: "WABA ID", ok: Boolean(wabaId.trim()) },
                { label: "Phone Number ID", ok: Boolean(phoneNumberId.trim()) },
                { label: "Access Token", ok: Boolean(savedTokenLast4 || accessToken.trim()) },
                { label: "Webhook Ready", ok: Boolean(webhookUrl) },
              ].map((item) => (
                <span
                  key={item.label}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    item.ok
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {item.ok ? "✓" : "○"} {item.label}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <a
                href="https://developers.facebook.com/tools/debug/accesstoken/"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-black/[0.1] px-2.5 py-1 text-[11.5px] font-medium text-slate-700 hover:bg-slate-50"
              >
                Debug Token
              </a>
              <button
                type="button"
                onClick={() => {
                  void loadConfig();
                  setNotice("Re-synced WhatsApp Cloud API health status.");
                }}
                className="rounded-lg border border-black/[0.1] px-2.5 py-1 text-[11.5px] font-medium text-slate-700 hover:bg-slate-50"
              >
                Re-sync
              </button>
            </div>
          </div>
        </div>
      )}

      {waTab === "setup" && (
        <form onSubmit={handleSaveAll} className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        {/* Left: Step 1 — Connection Mode */}
        <div className="space-y-4">
          <section className="rounded-xl border border-black/[0.08] bg-white p-5">
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
              1. Choose how to connect WhatsApp
            </h3>
            <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
              Keep your existing WhatsApp Business phone app running, or connect directly with Cloud API keys.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setConnectionMode("coexistence")}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  connectionMode === "coexistence"
                    ? "border-[#2563eb] bg-blue-50/40 ring-1 ring-[#2563eb]"
                    : "border-black/[0.08] bg-white hover:border-black/[0.16]"
                }`}
              >
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                  <Smartphone className="h-4 w-4 text-emerald-600" />
                  <span>Coexistence (Keep Phone App)</span>
                </div>
                <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--text-muted)]">
                  Use your same WhatsApp Business number on your phone and here together via Meta Embedded Signup (`smb_message_echoes`).
                </p>
              </button>

              <button
                type="button"
                onClick={() => setConnectionMode("cloud_api")}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  connectionMode === "cloud_api"
                    ? "border-[#2563eb] bg-blue-50/40 ring-1 ring-[#2563eb]"
                    : "border-black/[0.08] bg-white hover:border-black/[0.16]"
                }`}
              >
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                  <KeyRound className="h-4 w-4 text-[#2563eb]" />
                  <span>WhatsApp Cloud API Keys</span>
                </div>
                <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--text-muted)]">
                  Paste Phone Number ID, WABA ID, and a permanent Meta System User Token directly (Fabula / wacrm setup).
                </p>
              </button>
            </div>

            {/* Mode A: Coexistence launch */}
            {connectionMode === "coexistence" ? (
              <div className="mt-4 rounded-xl border border-black/[0.08] bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                      Meta Embedded Signup (Coexistence)
                    </div>
                    <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                      Requires `META_APP_ID` and `WHATSAPP_EMBEDDED_SIGNUP_CONFIG_ID` in `apps/web/.env.local`.
                    </p>
                  </div>
                  {embeddedSignupUrl ? (
                    <a
                      href={embeddedSignupUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8]"
                    >
                      <span>Launch Meta Signup</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11.5px] font-medium text-amber-800">
                      Add Meta Config ID to enable 1-click launch
                    </span>
                  )}
                </div>
              </div>
            ) : (
              /* Mode B: Cloud API Form */
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="wa-phone-id"
                      className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]"
                    >
                      Phone Number ID
                    </label>
                    <input
                      id="wa-phone-id"
                      value={phoneNumberId}
                      onChange={(e) => setPhoneNumberId(e.target.value)}
                      placeholder="109876543210123"
                      className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 font-mono text-[12.5px] outline-none focus:border-[#2563eb]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="wa-waba-id"
                      className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]"
                    >
                      WhatsApp Business Account ID (WABA)
                    </label>
                    <input
                      id="wa-waba-id"
                      value={wabaId}
                      onChange={(e) => setWabaId(e.target.value)}
                      placeholder="209876543210456"
                      className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 font-mono text-[12.5px] outline-none focus:border-[#2563eb]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="wa-display-phone"
                      className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]"
                    >
                      Display Phone Number
                    </label>
                    <input
                      id="wa-display-phone"
                      value={displayPhone}
                      onChange={(e) => setDisplayPhone(e.target.value)}
                      placeholder="+91 98480 12345"
                      className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] outline-none focus:border-[#2563eb]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="wa-token"
                      className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]"
                    >
                      Permanent System User Token{" "}
                      {savedTokenLast4 && (
                        <span className="font-mono text-[11px] text-emerald-700">
                          (saved ••••{savedTokenLast4})
                        </span>
                      )}
                    </label>
                    <input
                      id="wa-token"
                      type="password"
                      value={accessToken}
                      onChange={(e) => setAccessToken(e.target.value)}
                      placeholder="EAAG..."
                      className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 font-mono text-[12.5px] outline-none focus:border-[#2563eb]"
                    />
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Webhook Copy Card */}
          <section className="rounded-xl border border-black/[0.08] bg-white p-5">
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
              Webhook Callback URL (paste in Meta Developer Portal)
            </h3>
            <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
              Subscribe to `messages` and `smb_message_echoes` fields in Meta App → WhatsApp → Configuration.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <input
                id="wa-webhook-url"
                name="waWebhookUrl"
                readOnly
                value={webhookUrl}
                aria-label="WhatsApp Webhook URL"
                className="h-9 flex-1 rounded-lg border border-black/[0.1] bg-slate-50 px-3 font-mono text-[12px] text-slate-700 outline-none"
              />
              <button
                type="button"
                onClick={handleCopyWebhook}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-black/[0.1] bg-white px-3 text-[12px] font-medium text-slate-800 hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </button>
            </div>
          </section>
        </div>

        {/* Right: Step 2 — Unified Automation Config */}
        <section className="flex flex-col justify-between rounded-xl border border-black/[0.08] bg-white p-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Workflow className="h-4.5 w-4.5 text-[#2563eb]" />
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                2. Automation & AI Reply Rules
              </h3>
            </div>
            <p className="text-[12.5px] text-[var(--text-muted)]">
              Saved together with your WhatsApp connection so replies start working immediately.
            </p>

            <div className="space-y-3 border-t border-black/[0.06] pt-4">
              <label htmlFor="wa-ai-autoreply" className="flex items-start gap-2.5 text-[13px]">
                <input
                  id="wa-ai-autoreply"
                  name="waAiAutoReply"
                  type="checkbox"
                  checked={aiAutoReply}
                  onChange={(e) => setAiAutoReply(e.target.checked)}
                  className="mt-0.5 accent-[#2563eb]"
                />
                <span>
                  <span className="block font-medium text-[var(--text-primary)]">
                    Enable AI Auto-Reply
                  </span>
                  <span className="text-[11.5px] text-[var(--text-muted)]">
                    Answers incoming WhatsApp messages using your Knowledge & Catalog.
                  </span>
                </span>
              </label>

              <label htmlFor="wa-coexist-pause" className="flex items-start gap-2.5 text-[13px]">
                <input
                  id="wa-coexist-pause"
                  name="waCoexistencePhonePause"
                  type="checkbox"
                  checked={coexistencePhonePause}
                  onChange={(e) => setCoexistencePhonePause(e.target.checked)}
                  className="mt-0.5 accent-[#2563eb]"
                />
                <span>
                  <span className="block font-medium text-[var(--text-primary)]">
                    Pause AI when replying from Phone App
                  </span>
                  <span className="text-[11.5px] text-[var(--text-muted)]">
                    Detects `smb_message_echoes` from your mobile app so AI never talks over you.
                  </span>
                </span>
              </label>

              <label htmlFor="wa-auto-lead" className="flex items-start gap-2.5 text-[13px]">
                <input
                  id="wa-auto-lead"
                  name="waAutoCreateLead"
                  type="checkbox"
                  checked={autoCreateLead}
                  onChange={(e) => setAutoCreateLead(e.target.checked)}
                  className="mt-0.5 accent-[#2563eb]"
                />
                <span>
                  <span className="block font-medium text-[var(--text-primary)]">
                    Auto-create CRM Leads
                  </span>
                  <span className="text-[11.5px] text-[var(--text-muted)]">
                    Every new WhatsApp enquiry is added to Leads automatically.
                  </span>
                </span>
              </label>
            </div>

            <div>
              <label
                htmlFor="wa-safety-mode"
                className="mb-1.5 block text-[12px] font-medium text-[var(--text-primary)]"
              >
                Reply safety mode
              </label>
              <select
                id="wa-safety-mode"
                value={defaultMode}
                onChange={(e) => setDefaultMode(e.target.value as SafetyMode)}
                className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] outline-none focus:border-[#2563eb]"
              >
                <option value="approval_required">Checks with you (recommended)</option>
                <option value="controlled_auto">Acts on its own</option>
                <option value="suggest_only">Draft only</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="wa-welcome-reply"
                className="mb-1.5 block text-[12px] font-medium text-[var(--text-primary)]"
              >
                Default greeting reply
              </label>
              <textarea
                id="wa-welcome-reply"
                rows={3}
                value={welcomeReply}
                onChange={(e) => setWelcomeReply(e.target.value)}
                className="w-full rounded-lg border border-black/[0.1] bg-white p-3 text-[12.5px] outline-none focus:border-[#2563eb]"
              />
            </div>

            {/* Phase 3: Operating Hours, Fallback & Dual AI Engine */}
            <div className="space-y-3 border-t border-black/[0.06] pt-3">
              <label className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-primary)]">
                <span>Bot Operating Hours Restriction</span>
                <input
                  type="checkbox"
                  checked={operatingHoursEnabled}
                  onChange={(e) => setOperatingHoursEnabled(e.target.checked)}
                  className="accent-[#2563eb]"
                />
              </label>
              {operatingHoursEnabled && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="time"
                    value={operatingStart}
                    onChange={(e) => setOperatingStart(e.target.value)}
                    className="h-8 rounded-lg border border-black/[0.1] px-2.5 text-[12px]"
                  />
                  <input
                    type="time"
                    value={operatingEnd}
                    onChange={(e) => setOperatingEnd(e.target.value)}
                    className="h-8 rounded-lg border border-black/[0.1] px-2.5 text-[12px]"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]">
                  AI Engine (Gemini + OpenAI + FlowiseAI)
                </label>
                <select
                  value={aiEngine}
                  onChange={(e) => setAiEngine(e.target.value as "gemini" | "openai" | "flowise")}
                  className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 text-[12.5px] outline-none focus:border-[#2563eb]"
                >
                  <option value="gemini">Gemini 3.5 Flash-Lite (Multilingual Indian + English)</option>
                  <option value="openai">OpenAI GPT-4o-mini (Assistant / FAQ)</option>
                  <option value="flowise">FlowiseAI Visual LLM Endpoint</option>
                </select>
              </div>
              {aiEngine === "flowise" && (
                <input
                  value={flowiseUrl}
                  onChange={(e) => setFlowiseUrl(e.target.value)}
                  placeholder="https://your-flowise-host/api/v1/prediction/..."
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 font-mono text-[12px]"
                />
              )}
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]">
                  Bot Failure Fallback Message
                </label>
                <input
                  value={fallbackMessage}
                  onChange={(e) => setFallbackMessage(e.target.value)}
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[12.5px] outline-none focus:border-[#2563eb]"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2563eb] text-[13px] font-medium text-white transition-colors hover:bg-[#1d4ed8] disabled:opacity-60"
          >
            {connected ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>{saving ? "Saving…" : "Save WhatsApp & Automation"}</span>
          </button>
        </section>
      </form>
      )}

      {waTab === "broadcasts" && (
        <CampaignStudioPanel
          templates={templates}
          broadcasts={broadcasts}
          selectedTemplate={bcTemplate}
          onSelectTemplate={setBcTemplate}
          onReload={loadCrmExtras}
          onNotice={setNotice}
        />
      )}

      {waTab === "templates" && (
        <TemplateStudioPanel
          templates={templates}
          onReload={loadCrmExtras}
          onUseForBroadcast={(name) => {
            setBcTemplate(name);
            setWaTab("broadcasts");
          }}
          onNotice={setNotice}
        />
      )}

      {waTab === "logs" && <MessageLogsPanel />}

      {waTab === "quick_replies" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
          <form
            onSubmit={handleAddQuickReply}
            className="space-y-4 rounded-xl border border-black/[0.08] bg-white p-5"
          >
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                New Quick Reply
              </h3>
              <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                Save reusable `/shortcut` messages for instant replies in Inbox.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="qr-shortcut" className="mb-1 block text-[12px] font-medium">
                  Shortcut
                </label>
                <input
                  id="qr-shortcut"
                  value={qrShortcut}
                  onChange={(e) => setQrShortcut(e.target.value)}
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 font-mono text-[12.5px] outline-none focus:border-[#2563eb]"
                />
              </div>
              <div>
                <label htmlFor="qr-title" className="mb-1 block text-[12px] font-medium">
                  Title
                </label>
                <input
                  id="qr-title"
                  required
                  value={qrTitle}
                  onChange={(e) => setQrTitle(e.target.value)}
                  placeholder="Clinic Timings"
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                />
              </div>
            </div>
            <div>
              <label htmlFor="qr-content" className="mb-1 block text-[12px] font-medium">
                Message text
              </label>
              <textarea
                id="qr-content"
                rows={4}
                required
                value={qrContent}
                onChange={(e) => setQrContent(e.target.value)}
                placeholder="We are open Monday–Saturday, 9:30 AM to 8:00 PM."
                className="w-full rounded-lg border border-black/[0.1] p-3 text-[12.5px] outline-none focus:border-[#2563eb]"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563eb] text-[12.5px] font-medium text-white hover:bg-[#1d4ed8]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Save Quick Reply</span>
            </button>
          </form>

          <div className="rounded-xl border border-black/[0.08] bg-white p-5">
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Saved Quick Replies ({quickReplies.length})
            </h3>
            {quickReplies.length === 0 ? (
              <p className="mt-4 text-[12.5px] text-[var(--text-muted)]">
                No quick replies saved yet. Add `/timings`, `/location`, or `/price` on the left.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {quickReplies.map((qr) => (
                  <div
                    key={qr.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-black/[0.07] bg-slate-50/60 p-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#2563eb]">
                          {qr.shortcut}
                        </span>
                        <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                          {qr.title}
                        </span>
                      </div>
                      <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                        {qr.content}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete ${qr.title}`}
                      onClick={() => {
                        setQuickReplies((prev) => prev.filter((item) => item.id !== qr.id));
                        const user = getFirebaseAuth()?.currentUser;
                        if (user) {
                          void user.getIdToken().then((token) =>
                            fetch(`/api/whatsapp/quick-replies?id=${encodeURIComponent(qr.id)}`, {
                              method: "DELETE",
                              headers: { Authorization: `Bearer ${token}` },
                            })
                          );
                        }
                      }}
                      className="rounded-md p-1 text-[var(--text-muted)] hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
