"use client";

import { useEffect, useState } from "react";
import { getFirebaseAuth } from "@/lib/firebase-client";
import {
  BellOff,
  Building2,
  Calendar,
  CreditCard,
  FlaskConical,
  Globe,
  KeyRound,
  Mail,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Palette,
  Phone,
  Plus,
  Radio,
  Store,
  Table2,
  Tag,
  ThumbsUp,
  Trash2,
  Users,
} from "lucide-react";
import { PlatformIcon } from "@/components/platform-icon";
import {
  DeveloperApiPanel,
  IntegrationsHubPanel,
} from "@/components/integrations-developer-panels";

type SettingsTab =
  | "organization"
  | "channels"
  | "integrations"
  | "api_access"
  | "muted"
  | "branding"
  | "team"
  | "categories"
  | "scheduling"
  | "test_drive";

interface SettingsViewProps {
  orgName?: string;
  appUrl?: string;
  metaApiVersion?: string;
  firebaseConfigured?: boolean;
  metaConfigured?: boolean;
  onConnectChannel?: (channelName: string) => void;
  onOpenSimulator?: () => void;
  onOrgNameUpdated?: (name: string) => void;
}

interface ChannelCardDef {
  id: string;
  name: string;
  status: string;
  available: boolean;
  bgClass: string;
  iconColor: string;
  icon: "whatsapp" | "instagram" | "facebook" | "sms" | "voice" | "gbp" | "gads" | "email" | "webchat" | "razorpay" | "sheets";
}

const CHANNEL_CARDS: ChannelCardDef[] = [
  { id: "whatsapp", name: "WhatsApp", status: "Coexistence ready · Phone + AI", available: true, bgClass: "bg-emerald-50", iconColor: "text-emerald-600", icon: "whatsapp" },
  { id: "instagram", name: "Instagram", status: "Ready to connect", available: true, bgClass: "bg-rose-50", iconColor: "text-rose-500", icon: "instagram" },
  { id: "facebook", name: "Facebook", status: "Ready to connect", available: true, bgClass: "bg-blue-50", iconColor: "text-blue-600", icon: "facebook" },
  { id: "sms", name: "SMS", status: "Ready to connect", available: true, bgClass: "bg-slate-100", iconColor: "text-slate-600", icon: "sms" },
  { id: "voice", name: "Voice / Calls", status: "Ready to connect", available: true, bgClass: "bg-slate-100", iconColor: "text-slate-600", icon: "voice" },
  { id: "gbp", name: "Google Business", status: "Coming soon", available: false, bgClass: "bg-sky-50", iconColor: "text-sky-600", icon: "gbp" },
  { id: "gads", name: "Google Ads", status: "Coming soon", available: false, bgClass: "bg-amber-50", iconColor: "text-amber-600", icon: "gads" },
  { id: "email", name: "Email", status: "Coming soon", available: false, bgClass: "bg-slate-100", iconColor: "text-slate-500", icon: "email" },
  { id: "webchat", name: "Web chat", status: "Coming soon", available: false, bgClass: "bg-slate-100", iconColor: "text-slate-500", icon: "webchat" },
];

const PAYMENT_CARDS: ChannelCardDef[] = [
  { id: "razorpay", name: "Razorpay", status: "Ready to connect", available: true, bgClass: "bg-blue-50", iconColor: "text-blue-600", icon: "razorpay" },
  { id: "cashfree", name: "Cashfree", status: "Ready to connect", available: true, bgClass: "bg-violet-50", iconColor: "text-violet-600", icon: "razorpay" },
  { id: "phonepe", name: "PhonePe", status: "Ready to connect", available: true, bgClass: "bg-purple-50", iconColor: "text-purple-600", icon: "razorpay" },
];

const INTEGRATION_CARDS: ChannelCardDef[] = [
  { id: "sheets", name: "Google Sheets", status: "Ready to connect", available: true, bgClass: "bg-emerald-50", iconColor: "text-emerald-600", icon: "sheets" },
];

const TABS: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }> = [
  { id: "organization", label: "Organization", icon: Building2 },
  { id: "channels", label: "Channels", icon: Radio },
  { id: "integrations", label: "Integrations", icon: Table2 },
  { id: "api_access", label: "API Access", icon: KeyRound },
  { id: "muted", label: "Muted contacts", icon: BellOff },
  { id: "branding", label: "Branding", icon: Palette },
  { id: "team", label: "Team", icon: Users },
  { id: "categories", label: "Categories", icon: Tag },
  { id: "scheduling", label: "Scheduling", icon: Calendar },
  { id: "test_drive", label: "Test drive", icon: FlaskConical },
];

function ChannelIcon({ card }: { card: ChannelCardDef }) {
  switch (card.icon) {
    case "whatsapp":
      return <MessageCircle className={`h-4.5 w-4.5 ${card.iconColor}`} strokeWidth={1.8} />;
    case "instagram":
      return <PlatformIcon platform="Instagram" className="h-4.5 w-4.5" />;
    case "facebook":
      return <ThumbsUp className={`h-4.5 w-4.5 ${card.iconColor}`} strokeWidth={1.8} />;
    case "sms":
      return <MessageSquare className={`h-4.5 w-4.5 ${card.iconColor}`} strokeWidth={1.75} />;
    case "voice":
      return <Phone className={`h-4.5 w-4.5 ${card.iconColor}`} strokeWidth={1.75} />;
    case "gbp":
      return <Store className={`h-4.5 w-4.5 ${card.iconColor}`} strokeWidth={1.75} />;
    case "gads":
      return <Megaphone className={`h-4.5 w-4.5 ${card.iconColor}`} strokeWidth={1.75} />;
    case "email":
      return <Mail className={`h-4.5 w-4.5 ${card.iconColor}`} strokeWidth={1.75} />;
    case "webchat":
      return <Globe className={`h-4.5 w-4.5 ${card.iconColor}`} strokeWidth={1.75} />;
    case "razorpay":
      return <CreditCard className={`h-4.5 w-4.5 ${card.iconColor}`} strokeWidth={1.75} />;
    case "sheets":
      return <Table2 className={`h-4.5 w-4.5 ${card.iconColor}`} strokeWidth={1.75} />;
  }
}

function ChannelRowCard({
  card,
  onConnect,
}: {
  card: ChannelCardDef;
  onConnect: (name: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-black/[0.08] bg-white px-4 py-3.5">
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${card.bgClass}`}
        >
          <ChannelIcon card={card} />
        </div>
        <div className="min-w-0">
          <div className="truncate text-[13.5px] font-semibold text-[var(--text-primary)]">
            {card.name}
          </div>
          <div className="truncate text-[11.5px] text-[var(--text-muted)]">{card.status}</div>
        </div>
      </div>

      {card.available ? (
        <button
          type="button"
          onClick={() => onConnect(card.name)}
          className="shrink-0 rounded-full border border-black/[0.1] bg-white px-3.5 py-1 text-[12px] font-medium text-slate-800 transition-colors hover:border-[#2563eb]/40 hover:text-[#2563eb]"
        >
          Connect
        </button>
      ) : (
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500">
          Soon
        </span>
      )}
    </div>
  );
}

export function SettingsView({
  orgName = "My Business Workspace",
  appUrl = "http://localhost:3000",
  metaApiVersion = "v27.0",
  firebaseConfigured = false,
  metaConfigured = false,
  onConnectChannel,
  onOpenSimulator,
  onOrgNameUpdated,
}: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("channels");
  const [notice, setNotice] = useState<string | null>(null);
  const [savingOrg, setSavingOrg] = useState(false);

  // Muted contacts local state
  const [mutedInput, setMutedInput] = useState("");
  const [mutedContacts, setMutedContacts] = useState<string[]>([
    "+91 98480 00000",
  ]);

  // Categories local state
  const [catInput, setCatInput] = useState("");
  const [categories, setCategories] = useState<string[]>([
    "Appointments",
    "Pricing & Packages",
    "Home Delivery",
  ]);

  // Organization & branding local state
  const [bizName, setBizName] = useState(orgName);
  const [brandColor, setBrandColor] = useState("#2563eb");
  const [hoursStart, setHoursStart] = useState("09:00");
  const [hoursEnd, setHoursEnd] = useState("20:00");

  useEffect(() => {
    setBizName(orgName);
  }, [orgName]);

  async function handleSaveBusinessName() {
    const clean = bizName.trim();
    if (!clean) {
      setNotice("Enter a business name before saving.");
      return;
    }
    setSavingOrg(true);
    setNotice(null);
    try {
      const user = getFirebaseAuth()?.currentUser;
      if (!user) {
        onOrgNameUpdated?.(clean);
        setNotice("Updated locally. Sign in to save to Firestore permanently.");
        return;
      }
      const token = await user.getIdToken();
      const res = await fetch("/api/org/bootstrap", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: clean }),
      });
      if (!res.ok) {
        setNotice("Could not save business name to Firestore.");
        return;
      }
      onOrgNameUpdated?.(clean);
      setNotice(`Saved business name "${clean}" to Firestore.`);
    } finally {
      setSavingOrg(false);
    }
  }

  function handleConnect(name: string) {
    if (name === "Google Sheets") {
      setActiveTab("integrations");
      return;
    }
    if (onConnectChannel) {
      onConnectChannel(name);
      return;
    }
    setNotice(
      `Ready to connect ${name}. Add the corresponding API keys in apps/web/.env.local to activate live sync.`
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
          Settings
        </h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Your business, channels, branding, team and catalog.
        </p>
      </div>

      {/* Horizontal underline tab bar matching Reznt screenshot */}
      <div className="-mx-1 overflow-x-auto border-b border-black/[0.08] px-1">
        <div className="flex min-w-max items-center gap-6">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setNotice(null);
                }}
                className={`-mb-px inline-flex items-center gap-2 border-b-2 pb-3 text-[13px] font-medium transition-colors ${
                  active
                    ? "border-[#2563eb] text-[#2563eb]"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.75} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-2.5 text-[12.5px] font-medium text-blue-800">
          {notice}
        </div>
      )}

      {/* CHANNELS TAB */}
      {activeTab === "channels" && (
        <div className="divide-y divide-black/[0.07]">
          {/* Channels section */}
          <section className="grid grid-cols-1 gap-6 pb-8 lg:grid-cols-[260px_minmax(0,1fr)]">
            <div>
              <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Channels</h3>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                Where Social by Aispace talks to your customers. 5 are available to connect today.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {CHANNEL_CARDS.map((card) => (
                <ChannelRowCard key={card.id} card={card} onConnect={handleConnect} />
              ))}
            </div>
          </section>

          {/* Payments section */}
          <section className="grid grid-cols-1 gap-6 py-8 lg:grid-cols-[260px_minmax(0,1fr)]">
            <div>
              <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Payments</h3>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                Send payment links in chat and see orders marked paid on their own.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {PAYMENT_CARDS.map((card) => (
                <ChannelRowCard key={card.id} card={card} onConnect={handleConnect} />
              ))}
            </div>
          </section>

          {/* Integrations section */}
          <section className="grid grid-cols-1 gap-6 pt-8 lg:grid-cols-[260px_minmax(0,1fr)]">
            <div>
              <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Integrations</h3>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                Keep your customers and orders in the tools you already use.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {INTEGRATION_CARDS.map((card) => (
                <ChannelRowCard key={card.id} card={card} onConnect={handleConnect} />
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ORGANIZATION TAB */}
      {activeTab === "organization" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div>
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Organization</h3>
            <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
              Workspace identity, domain and live backend status.
            </p>
          </div>
          <div className="max-w-2xl space-y-4 rounded-xl border border-black/[0.08] bg-white p-5">
            <div>
              <label
                htmlFor="settings-org-name"
                className="mb-1.5 block text-[12px] font-medium text-[var(--text-primary)]"
              >
                Business name
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="settings-org-name"
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  className="h-9 flex-1 rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[#2563eb]"
                />
                <button
                  type="button"
                  disabled={savingOrg}
                  onClick={() => void handleSaveBusinessName()}
                  className="inline-flex h-9 items-center rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-60"
                >
                  {savingOrg ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
            <dl className="space-y-2.5 border-t border-black/[0.06] pt-4 text-[12.5px]">
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--text-muted)]">Configured app URL</dt>
                <dd className="font-mono text-[12px] text-[var(--text-primary)]">{appUrl}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--text-muted)]">Future production domain</dt>
                <dd className="font-mono text-[12px] text-[var(--text-primary)]">social.aispace.co.in</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--text-muted)]">Firebase backend</dt>
                <dd className={`font-medium ${firebaseConfigured ? "text-emerald-700" : "text-amber-700"}`}>
                  {firebaseConfigured ? "Configured" : "Pending env keys"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--text-muted)]">Meta Graph API</dt>
                <dd className="font-mono text-[12px] text-[var(--text-primary)]">
                  {metaApiVersion} ({metaConfigured ? "configured" : "pending keys"})
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* MUTED CONTACTS TAB */}
      {activeTab === "muted" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div>
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Muted contacts</h3>
            <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
              The assistant will never auto-reply to phone numbers or handles listed here.
            </p>
          </div>
          <div className="max-w-xl space-y-3 rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex gap-2">
              <input
                value={mutedInput}
                onChange={(e) => setMutedInput(e.target.value)}
                placeholder="Phone number or @handle"
                className="h-9 flex-1 rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] outline-none focus:border-[#2563eb]"
              />
              <button
                type="button"
                onClick={() => {
                  const val = mutedInput.trim();
                  if (!val) return;
                  setMutedContacts((prev) => (prev.includes(val) ? prev : [...prev, val]));
                  setMutedInput("");
                }}
                className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#2563eb] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
            <ul className="divide-y divide-black/[0.06]">
              {mutedContacts.map((contact) => (
                <li key={contact} className="flex items-center justify-between py-2.5 text-[13px]">
                  <span className="font-mono text-[12.5px] text-[var(--text-primary)]">{contact}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${contact}`}
                    onClick={() => setMutedContacts((prev) => prev.filter((c) => c !== contact))}
                    className="rounded-md p-1 text-[var(--text-muted)] hover:bg-slate-100 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* BRANDING TAB */}
      {activeTab === "branding" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div>
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Branding</h3>
            <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
              Accent color used across your posters, Studio templates and replies.
            </p>
          </div>
          <div className="max-w-xl rounded-xl border border-black/[0.08] bg-white p-5">
            <label
              htmlFor="settings-brand-color"
              className="mb-2 block text-[12px] font-medium text-[var(--text-primary)]"
            >
              Primary brand color
            </label>
            <div className="flex items-center gap-3">
              <input
                id="settings-brand-color"
                type="color"
                value={brandColor}
                onChange={(e) => setBrandColor(e.target.value)}
                className="h-9 w-12 cursor-pointer rounded-lg border border-black/[0.1] bg-white p-0.5"
              />
              <span className="font-mono text-[12.5px] text-[var(--text-secondary)]">
                {brandColor}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TEAM TAB */}
      {activeTab === "team" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div>
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Team</h3>
            <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
              Role-based access across Super Admin, Agency, Marketer and Staff accounts.
            </p>
          </div>
          <div className="max-w-xl rounded-xl border border-black/[0.08] bg-white p-5 text-[13px] text-[var(--text-secondary)]">
            Team invitations and custom Firebase role claims are managed by the workspace owner in the Super Admin console.
          </div>
        </div>
      )}

      {/* CATEGORIES TAB */}
      {activeTab === "categories" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div>
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Categories</h3>
            <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
              Organize your catalog items and customer enquiries.
            </p>
          </div>
          <div className="max-w-xl space-y-3 rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex gap-2">
              <input
                value={catInput}
                onChange={(e) => setCatInput(e.target.value)}
                placeholder="New category"
                className="h-9 flex-1 rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] outline-none focus:border-[#2563eb]"
              />
              <button
                type="button"
                onClick={() => {
                  const val = catInput.trim();
                  if (!val) return;
                  setCategories((prev) => (prev.includes(val) ? prev : [...prev, val]));
                  setCatInput("");
                }}
                className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#2563eb] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-slate-50 px-3 py-1 text-[12px] font-medium text-slate-800"
                >
                  {cat}
                  <button
                    type="button"
                    aria-label={`Remove ${cat}`}
                    onClick={() => setCategories((prev) => prev.filter((c) => c !== cat))}
                    className="text-slate-400 hover:text-red-600"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SCHEDULING TAB */}
      {activeTab === "scheduling" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div>
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Scheduling</h3>
            <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
              Set the business hours your assistant quotes to customers.
            </p>
          </div>
          <div className="max-w-md rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="hours-start"
                  className="mb-1.5 block text-[12px] font-medium text-[var(--text-primary)]"
                >
                  Opens
                </label>
                <input
                  id="hours-start"
                  type="time"
                  value={hoursStart}
                  onChange={(e) => setHoursStart(e.target.value)}
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-2.5 text-[13px] outline-none focus:border-[#2563eb]"
                />
              </div>
              <div>
                <label
                  htmlFor="hours-end"
                  className="mb-1.5 block text-[12px] font-medium text-[var(--text-primary)]"
                >
                  Closes
                </label>
                <input
                  id="hours-end"
                  type="time"
                  value={hoursEnd}
                  onChange={(e) => setHoursEnd(e.target.value)}
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-2.5 text-[13px] outline-none focus:border-[#2563eb]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* INTEGRATIONS TAB */}
      {activeTab === "integrations" && <IntegrationsHubPanel appUrl={appUrl} />}

      {/* API ACCESS TAB */}
      {activeTab === "api_access" && <DeveloperApiPanel appUrl={appUrl} />}

      {/* TEST DRIVE TAB */}
      {activeTab === "test_drive" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div>
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Test drive</h3>
            <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
              Try your assistant with real-looking WhatsApp and Instagram chats before going live.
            </p>
          </div>
          <div className="max-w-xl rounded-xl border border-black/[0.08] bg-white p-5">
            <p className="text-[13px] text-[var(--text-secondary)]">
              The Simulator uses your real rules and knowledge without sending messages to real customers.
            </p>
            {onOpenSimulator && (
              <button
                type="button"
                onClick={onOpenSimulator}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8]"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>Open Simulator</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
