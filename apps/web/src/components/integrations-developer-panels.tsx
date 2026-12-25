"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Copy, Eye, EyeOff, KeyRound, RefreshCw, ShoppingBag, Table2 } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";

interface HubConfig {
  googleSheets: {
    webAppUrl: string;
    inboundEnabled: boolean;
    outboundTemplateName: string;
    phoneColIndex: number;
    fieldMappings: string[];
  };
  shopify: {
    storeDomain: string;
    tokenLast4: string;
    enabled: boolean;
  };
  woocommerce: {
    storeUrl: string;
    keyLast4: string;
    enabled: boolean;
  };
  apiAccess: {
    apiKey: string;
    inboundForwardingEnabled: boolean;
    inboundWebhookUrl: string;
  };
}

const SHEET_HEADERS = [
  "Date & Time",
  "Phone Number",
  "Full Name",
  "Email",
  "Country",
  "Message Body",
  "Media URL",
  "Message ID",
  "Status",
];

const INBOUND_APPS_SCRIPT = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);
  var rows = sheet.getDataRange().getValues();
  var headers = rows[0] || [];
  var phoneIdx = headers.indexOf("Phone Number");
  var msgIdx = headers.indexOf("Message Body");
  for (var i = 1; i < rows.length; i++) {
    if (phoneIdx >= 0 && String(rows[i][phoneIdx]) === String(data.phone)) {
      var prev = msgIdx >= 0 ? String(rows[i][msgIdx]) : "";
      if (msgIdx >= 0) sheet.getRange(i + 1, msgIdx + 1).setValue(prev ? prev + ", " + data.message : data.message);
      return ContentService.createTextOutput(JSON.stringify({ updated: true })).setMimeType(ContentService.MimeType.JSON);
    }
  }
  sheet.appendRow([new Date(), data.phone, data.name || "", data.email || "", data.country || "IN", data.message, data.mediaUrl || "", data.messageId || "", "received"]);
  return ContentService.createTextOutput(JSON.stringify({ appended: true })).setMimeType(ContentService.MimeType.JSON);
}`;

export function IntegrationsHubPanel({ appUrl }: { appUrl: string }) {
  const [orgId, setOrgId] = useState("org_workspace");
  const [config, setConfig] = useState<HubConfig | null>(null);
  const [sheetsMode, setSheetsMode] = useState<"inbound" | "outbound">("inbound");
  const [shopifyToken, setShopifyToken] = useState("");
  const [wooKey, setWooKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadHub = useCallback(async () => {
    const user = getFirebaseAuth()?.currentUser;
    if (!user) return;
    const token = await user.getIdToken();
    const res = await fetch("/api/integrations", { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) {
      const data = (await res.json()) as { organizationId: string; config: HubConfig };
      setOrgId(data.organizationId);
      setConfig(data.config);
    }
  }, []);

  useEffect(() => {
    void loadHub();
  }, [loadHub]);

  async function savePatch(payload: Record<string, unknown>, successMessage: string) {
    const user = getFirebaseAuth()?.currentUser;
    if (!user) {
      setNotice("Sign in to save integration settings.");
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/integrations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as { config: HubConfig };
        setConfig(data.config);
        setNotice(successMessage);
      }
    } finally {
      setSaving(false);
    }
  }

  const outboundScript = config
    ? `function sendWhatsAppRow(rowIndex) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var row = sheet.getRange(rowIndex, 1, 1, 8).getValues()[0];
  UrlFetchApp.fetch("${appUrl}/api/whatsapp/broadcasts", {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify({
      name: "Google Sheet Row " + rowIndex,
      templateName: "${config.googleSheets.outboundTemplateName || "appointment_reminder"}",
      recipientsCsv: row[${config.googleSheets.phoneColIndex}] + ", " + (row[2] || "Customer")
    })
  });
}`
    : "";

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[12.5px] font-medium text-emerald-900">
          {notice}
        </div>
      )}

      {/* 1. Google Sheets Bi-Directional Hub */}
      <section className="rounded-xl border border-black/[0.08] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Table2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                Google Sheets WhatsApp Automation Hub
              </h3>
              <p className="text-[12px] text-[var(--text-muted)]">
                1 Customer = 1 Row inbound sync & outbound template trigger script generator.
              </p>
            </div>
          </div>
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[12px] font-medium">
            <button
              type="button"
              onClick={() => setSheetsMode("inbound")}
              className={`rounded-md px-3 py-1 ${
                sheetsMode === "inbound" ? "bg-white text-[var(--text-primary)] shadow-xs" : "text-slate-600"
              }`}
            >
              Save Messages TO Sheets
            </button>
            <button
              type="button"
              onClick={() => setSheetsMode("outbound")}
              className={`rounded-md px-3 py-1 ${
                sheetsMode === "outbound" ? "bg-white text-[var(--text-primary)] shadow-xs" : "text-slate-600"
              }`}
            >
              Send Templates FROM Sheets
            </button>
          </div>
        </div>

        {sheetsMode === "inbound" ? (
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 text-[12px] font-medium">1. Sheet Column Headers</div>
              <div className="flex flex-wrap gap-1.5">
                {SHEET_HEADERS.map((h) => (
                  <span key={h} className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                    {h}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[12px] font-medium">
                <span>2. Google Apps Script (Extensions → Apps Script)</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(INBOUND_APPS_SCRIPT);
                    setNotice("Copied Google Apps Script to clipboard.");
                  }}
                  className="inline-flex items-center gap-1 rounded border border-black/[0.1] px-2 py-0.5 text-[11px] hover:bg-slate-50"
                >
                  <Copy className="h-3 w-3" /> Copy Script
                </button>
              </div>
              <pre className="max-h-36 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-100">
                {INBOUND_APPS_SCRIPT}
              </pre>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <input
                value={config?.googleSheets.webAppUrl ?? ""}
                onChange={(e) =>
                  setConfig((prev) =>
                    prev
                      ? { ...prev, googleSheets: { ...prev.googleSheets, webAppUrl: e.target.value } }
                      : prev
                  )
                }
                placeholder="Paste deployed Google Web App URL (https://script.google.com/macros/s/.../exec)"
                className="h-9 rounded-lg border border-black/[0.1] px-3 font-mono text-[12px] outline-none focus:border-[#2563eb]"
              />
              <button
                type="button"
                disabled={saving || !config}
                onClick={() =>
                  config &&
                  void savePatch(
                    { googleSheets: { ...config.googleSheets, inboundEnabled: true } },
                    "Saved Google Sheets Web App endpoint."
                  )
                }
                className="h-9 rounded-lg bg-[#2563eb] px-4 text-[12px] font-medium text-white hover:bg-[#1d4ed8]"
              >
                Save Webhook Endpoint
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12px] font-medium">Approved Template Name</label>
                <input
                  value={config?.googleSheets.outboundTemplateName ?? ""}
                  onChange={(e) =>
                    setConfig((prev) =>
                      prev
                        ? {
                            ...prev,
                            googleSheets: {
                              ...prev.googleSheets,
                              outboundTemplateName: e.target.value,
                            },
                          }
                        : prev
                    )
                  }
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 font-mono text-[12px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium">Phone Column Index (0-Based)</label>
                <input
                  type="number"
                  min={0}
                  value={config?.googleSheets.phoneColIndex ?? 1}
                  onChange={(e) =>
                    setConfig((prev) =>
                      prev
                        ? {
                            ...prev,
                            googleSheets: {
                              ...prev.googleSheets,
                              phoneColIndex: Number(e.target.value) || 0,
                            },
                          }
                        : prev
                    )
                  }
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[12.5px]"
                />
              </div>
            </div>
            <pre className="max-h-36 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-100">
              {outboundScript}
            </pre>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(outboundScript);
                setNotice("Copied Outbound Sheets Script.");
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/[0.1] px-3 text-[12px] font-medium hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" /> Copy Outbound Script
            </button>
          </div>
        )}
      </section>

      {/* 2. Shopify & WooCommerce */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-xl border border-black/[0.08] bg-white p-5">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4.5 w-4.5 text-emerald-600" />
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Shopify Order Notifications
            </h3>
          </div>
          <p className="text-[12px] text-[var(--text-muted)]">
            Auto-send WhatsApp confirmations on `orders/create`, `paid`, `fulfilled`, and `cancelled`.
          </p>
          <input
            value={config?.shopify.storeDomain ?? ""}
            onChange={(e) =>
              setConfig((prev) =>
                prev ? { ...prev, shopify: { ...prev.shopify, storeDomain: e.target.value } } : prev
              )
            }
            placeholder="your-store.myshopify.com"
            className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[12.5px]"
          />
          <input
            type="password"
            value={shopifyToken}
            onChange={(e) => setShopifyToken(e.target.value)}
            placeholder={
              config?.shopify.tokenLast4
                ? `Admin API Token (saved ••••${config.shopify.tokenLast4})`
                : "Shopify Admin API Access Token"
            }
            className="h-9 w-full rounded-lg border border-black/[0.1] px-3 font-mono text-[12px]"
          />
          <div className="rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600">
            Webhook URL: {appUrl}/api/shopify/webhook/{orgId}
          </div>
          <button
            type="button"
            disabled={saving || !config}
            onClick={() =>
              config &&
              void savePatch(
                { shopify: { storeDomain: config.shopify.storeDomain, accessToken: shopifyToken, enabled: true } },
                "Saved Shopify store connection."
              )
            }
            className="h-9 w-full rounded-lg bg-[#2563eb] text-[12.5px] font-medium text-white hover:bg-[#1d4ed8]"
          >
            Save Shopify Integration
          </button>
        </section>

        <section className="space-y-3 rounded-xl border border-black/[0.08] bg-white p-5">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4.5 w-4.5 text-violet-600" />
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
              WordPress WooCommerce
            </h3>
          </div>
          <p className="text-[12px] text-[var(--text-muted)]">
            Connect WooCommerce REST keys for automated WhatsApp order & shipping updates.
          </p>
          <input
            value={config?.woocommerce.storeUrl ?? ""}
            onChange={(e) =>
              setConfig((prev) =>
                prev
                  ? { ...prev, woocommerce: { ...prev.woocommerce, storeUrl: e.target.value } }
                  : prev
              )
            }
            placeholder="https://yourstore.in"
            className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[12.5px]"
          />
          <input
            type="password"
            value={wooKey}
            onChange={(e) => setWooKey(e.target.value)}
            placeholder={
              config?.woocommerce.keyLast4
                ? `Consumer Key (saved ••••${config.woocommerce.keyLast4})`
                : "ck_xxxxxxxxxxxxxxxx"
            }
            className="h-9 w-full rounded-lg border border-black/[0.1] px-3 font-mono text-[12px]"
          />
          <div className="rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600">
            Webhook URL: {appUrl}/api/woocommerce/webhook/{orgId}
          </div>
          <button
            type="button"
            disabled={saving || !config}
            onClick={() =>
              config &&
              void savePatch(
                { woocommerce: { storeUrl: config.woocommerce.storeUrl, consumerKey: wooKey, enabled: true } },
                "Saved WooCommerce integration."
              )
            }
            className="h-9 w-full rounded-lg bg-[#2563eb] text-[12.5px] font-medium text-white hover:bg-[#1d4ed8]"
          >
            Save WooCommerce Integration
          </button>
        </section>
      </div>
    </div>
  );
}

export function DeveloperApiPanel({ appUrl }: { appUrl: string }) {
  const [config, setConfig] = useState<HubConfig | null>(null);
  const [showToken, setShowToken] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadHub = useCallback(async () => {
    const user = getFirebaseAuth()?.currentUser;
    if (!user) return;
    const token = await user.getIdToken();
    const res = await fetch("/api/integrations", { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) {
      const data = (await res.json()) as { config: HubConfig };
      setConfig(data.config);
    }
  }, []);

  useEffect(() => {
    void loadHub();
  }, [loadHub]);

  async function updateApi(patch: Record<string, unknown>, msg: string) {
    const user = getFirebaseAuth()?.currentUser;
    if (!user) return;
    setSaving(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/integrations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ apiAccess: patch }),
      });
      if (res.ok) {
        const data = (await res.json()) as { config: HubConfig };
        setConfig(data.config);
        setNotice(msg);
      }
    } finally {
      setSaving(false);
    }
  }

  const curlExample = `curl -X POST "${appUrl}/api/whatsapp/broadcasts" \\
  -H "Authorization: Bearer ${config?.apiAccess.apiKey || "ais_live_..."}" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"API Trigger","templateName":"appointment_reminder","recipientsCsv":"+919848012345, Priya"}'`;

  return (
    <div className="space-y-6">
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[12.5px] font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      <section className="space-y-4 rounded-xl border border-black/[0.08] bg-white p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4.5 w-4.5 text-[#2563eb]" />
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            REST API Credentials & Inbound Webhook Forwarding
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-[12px] font-medium">API Base URL</label>
            <input
              readOnly
              value={`${appUrl}/api`}
              className="h-9 w-full rounded-lg border border-black/[0.1] bg-slate-50 px-3 font-mono text-[12px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium">API Access Token</label>
            <div className="flex gap-1.5">
              <input
                readOnly
                type={showToken ? "text" : "password"}
                value={config?.apiAccess.apiKey ?? ""}
                className="h-9 flex-1 rounded-lg border border-black/[0.1] bg-slate-50 px-3 font-mono text-[12px]"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                className="rounded-lg border border-black/[0.1] px-2.5 hover:bg-slate-50"
                title="Show / hide token"
              >
                {showToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (config?.apiAccess.apiKey) {
                    void navigator.clipboard.writeText(config.apiAccess.apiKey);
                    setNotice("Copied API Access Token.");
                  }
                }}
                className="rounded-lg border border-black/[0.1] px-2.5 hover:bg-slate-50"
                title="Copy token"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void updateApi({ regenerate: true }, "Regenerated API Access Token.")}
                className="rounded-lg border border-black/[0.1] px-2.5 hover:bg-slate-50"
                title="Regenerate token"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-2 border-t border-black/[0.06] pt-4">
          <label className="flex items-center justify-between text-[12.5px] font-medium">
            <span>Enable Inbound Webhook Forwarding (CRM / n8n / Zapier)</span>
            <input
              type="checkbox"
              checked={config?.apiAccess.inboundForwardingEnabled ?? false}
              onChange={(e) =>
                setConfig((prev) =>
                  prev
                    ? {
                        ...prev,
                        apiAccess: {
                          ...prev.apiAccess,
                          inboundForwardingEnabled: e.target.checked,
                        },
                      }
                    : prev
                )
              }
              className="accent-[#2563eb]"
            />
          </label>
          <div className="flex gap-2">
            <input
              value={config?.apiAccess.inboundWebhookUrl ?? ""}
              onChange={(e) =>
                setConfig((prev) =>
                  prev
                    ? {
                        ...prev,
                        apiAccess: { ...prev.apiAccess, inboundWebhookUrl: e.target.value },
                      }
                    : prev
                )
              }
              placeholder="https://your-crm-or-n8n.com/webhook/social-inbound"
              className="h-9 flex-1 rounded-lg border border-black/[0.1] px-3 font-mono text-[12px]"
            />
            <button
              type="button"
              disabled={saving || !config}
              onClick={() =>
                config &&
                void updateApi(
                  {
                    inboundForwardingEnabled: config.apiAccess.inboundForwardingEnabled,
                    inboundWebhookUrl: config.apiAccess.inboundWebhookUrl,
                  },
                  "Saved Developer API & Webhook Forwarding."
                )
              }
              className="h-9 rounded-lg bg-[#2563eb] px-4 text-[12px] font-medium text-white hover:bg-[#1d4ed8]"
            >
              Save
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-2 rounded-xl border border-black/[0.08] bg-white p-5">
        <div className="flex items-center justify-between">
          <h4 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
            Interactive REST Example (cURL)
          </h4>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(curlExample);
              setNotice("Copied cURL command.");
            }}
            className="inline-flex items-center gap-1 rounded border border-black/[0.1] px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50"
          >
            <Copy className="h-3 w-3" /> Copy cURL
          </button>
        </div>
        <pre className="overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-100">
          {curlExample}
        </pre>
      </section>
    </div>
  );
}
