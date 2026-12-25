"use client";

import { useEffect, useRef, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  BarChart3,
  BookOpen,
  Bot,
  CalendarCheck,
  ChevronsUpDown,
  FlaskConical,
  Inbox,
  LayoutGrid,
  LogOut,
  MessageCircle,
  MessageSquareHeart,
  Package,
  Palette,
  Scale,
  Settings,
  ShoppingBag,
  Sparkles,
  Target,
  Wallet,
} from "lucide-react";
import { getFirebaseAuth, googleProvider } from "@/lib/firebase-client";
import { AutomationsView } from "@/components/automations-view";
import { BookingsView } from "@/components/bookings-view";
import { CatalogView } from "@/components/catalog-view";
import { CreditsView } from "@/components/credits-view";
import { GrowthAnalyticsView } from "@/components/growth-analytics-view";
import { InstagramAutoDmView } from "@/components/instagram-autodm-view";
import { KnowledgeView } from "@/components/knowledge-view";
import { OrdersView } from "@/components/orders-view";
import { LeadsView } from "@/components/leads-view";
import { OnboardingWizard } from "@/components/onboarding-wizard";
import { OverviewBentoView } from "@/components/overview-bento-view";
import { SettingsView } from "@/components/settings-view";
import { SimulatorView } from "@/components/simulator-view";
import { StudioView } from "@/components/studio-view";
import { UnifiedInboxView } from "@/components/unified-inbox-view";
import { WhatsAppHubView } from "@/components/whatsapp-hub-view";
import { buildDefaultBrandKit, type BrandKit } from "@/lib/brand-kit-types";
import { PREVIEW_LEADS, PREVIEW_MESSAGES, type PreviewLead } from "@/lib/preview-data";
import type { AutomationMode, AutomationRule } from "@social/core";

type UserTab =
  | "setup"
  | "overview"
  | "whatsapp"
  | "instagram"
  | "inbox"
  | "automations"
  | "catalog"
  | "orders"
  | "bookings"
  | "analytics"
  | "simulator"
  | "studio"
  | "knowledge"
  | "leads"
  | "credits"
  | "settings";

export function UserDashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [orgName, setOrgName] = useState("My Business Workspace");
  const [activeTab, setActiveTab] = useState<UserTab>("setup");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setProfileMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [profileMenuOpen]);

  // Login form state
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Scoped user workspace state (WhatsApp + Instagram AI Auto-Reply)
  const [leads, setLeads] = useState<PreviewLead[]>(PREVIEW_LEADS);
  const [brandKit, setBrandKit] = useState<BrandKit>(() =>
    buildDefaultBrandKit("user-brand", "My Business", "#5b46e8")
  );
  const [rules, setRules] = useState<AutomationRule[]>([
    {
      id: "rule-wa-price",
      name: "WhatsApp timings & booking",
      active: true,
      platform: "Facebook",
      mode: "approval_required",
      matchType: "contains",
      keywords: ["timings", "hours", "book", "slot"],
      excludeTerms: ["spam"],
      publicReplyTemplate: "Our team has your message and will confirm timings shortly.",
      privateReplyTemplate: "Share your preferred day to book your slot.",
      cooldownMinutes: 60,
      dailyCap: 50,
      createLead: true,
    },
    {
      id: "rule-ig-dm",
      name: "Instagram comment to DM",
      active: true,
      platform: "Instagram",
      mode: "suggest_only",
      matchType: "contains",
      keywords: ["price", "details", "checkup"],
      excludeTerms: [],
      publicReplyTemplate: "Thanks for commenting — we drafted details for you.",
      privateReplyTemplate: "Tell us what service you are looking for!",
      cooldownMinutes: 120,
      dailyCap: 40,
      createLead: true,
    },
  ]);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthReady(true);
      return;
    }
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setOrgId(null);
        return;
      }
      void (async () => {
        try {
          const idToken = await u.getIdToken();
          const res = await fetch("/api/org/bootstrap", {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (!res.ok) return;
          const data = (await res.json()) as {
            organizationId?: string;
            organization?: { name?: string };
          };
          if (data.organizationId) setOrgId(data.organizationId);
          if (data.organization?.name) setOrgName(data.organization.name);
        } catch {
          // Keep dashboard usable even if offline briefly
        }
      })();
    });
  }, []);

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    const auth = getFirebaseAuth();
    if (!auth) {
      setError("Firebase Auth is not initialized.");
      return;
    }
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "signin") {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    const auth = getFirebaseAuth();
    if (!auth) return;
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleReset() {
    const auth = getFirebaseAuth();
    if (!auth || !email.trim()) {
      setError("Enter your email first, then click Forgot password.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice(`Password reset link sent to ${email.trim()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset email.");
    } finally {
      setLoading(false);
    }
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="glass-card rounded-2xl px-6 py-4 text-[13px] text-[var(--text-secondary)]">
          Loading workspace…
        </div>
      </div>
    );
  }

  // Dedicated User Login Screen
  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="glass-panel w-full max-w-md rounded-3xl p-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11.5px] font-medium text-emerald-700">
            <Bot className="h-3.5 w-3.5" />
            <span>Social by Aispace · User Panel</span>
          </div>

          <h1 className="mt-4 text-[22px] font-semibold tracking-tight text-[var(--text-primary)]">
            {mode === "signin" ? "User dashboard login" : "Create user account"}
          </h1>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Sign in to manage your WhatsApp & Instagram inbox, AI auto-replies, and customer leads.
          </p>

          <form onSubmit={(e) => void handleEmailSubmit(e)} className="mt-5 space-y-3">
            <div>
              <label htmlFor="user-email" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                Email
              </label>
              <input
                id="user-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="test@yourbusiness.com"
                className="h-10 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
              />
            </div>
            <div>
              <label htmlFor="user-password" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                Password
              </label>
              <input
                id="user-password"
                name="password"
                type="password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="h-10 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
              />
            </div>

            {mode === "signin" && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleReset()}
                  className="text-[11.5px] font-medium text-[var(--accent-indigo)] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {notice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800">
                {notice}
              </div>
            )}
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="brand-gradient-btn h-10 w-full rounded-xl text-[13px] font-medium text-white disabled:opacity-60"
            >
              {loading ? "Signing in…" : mode === "signin" ? "Sign in to User Panel" : "Create account"}
            </button>
          </form>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogle()}
            className="mt-2.5 h-10 w-full rounded-xl border border-black/[0.1] bg-white text-[13px] font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            Continue with Google
          </button>

          <div className="mt-4 text-center text-[12px] text-[var(--text-muted)]">
            {mode === "signin" ? "New business user? " : "Already registered? "}
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode(mode === "signin" ? "signup" : "signin");
              }}
              className="font-medium text-[var(--accent-indigo)] hover:underline"
            >
              {mode === "signin" ? "Create account" : "Sign in"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full overflow-hidden">
      <div className="flex h-full w-full overflow-hidden">
        {/* Fixed-height Deep Navy Sidebar — stays locked while only main content scrolls */}
        <aside className="hidden h-full w-[248px] shrink-0 flex-col bg-[#0b162c] p-3.5 text-slate-200 md:flex">
          <div className="mb-4 flex items-center gap-2.5 px-1.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2563eb] text-[13px] font-bold text-white">
              S
            </div>
            <div className="text-[16px] font-semibold tracking-tight text-white">
              Social<span className="text-[#3b82f6]">.</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab("simulator")}
            className="mb-4 flex h-9 w-full items-center justify-between rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 text-[12.5px] text-slate-300 transition-colors hover:bg-white/[0.08]"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
              <span>Ask or command</span>
            </span>
            <kbd className="rounded border border-white/[0.12] bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              ⌘K
            </kbd>
          </button>

          <nav className="flex-1 space-y-4 overflow-y-auto" aria-label="User navigation">
            {[
              {
                title: "Engage",
                items: [
                  { key: "overview" as const, label: "Overview", icon: LayoutGrid },
                  { key: "inbox" as const, label: "Inbox", icon: Inbox },
                  { key: "whatsapp" as const, label: "WhatsApp", icon: MessageCircle },
                  { key: "instagram" as const, label: "Instagram", icon: MessageSquareHeart },
                ],
              },
              {
                title: "Growth",
                items: [
                  { key: "leads" as const, label: "Leads", icon: Target },
                  { key: "bookings" as const, label: "Bookings", icon: CalendarCheck },
                  { key: "catalog" as const, label: "Catalog", icon: Package },
                  { key: "orders" as const, label: "Orders", icon: ShoppingBag },
                  { key: "studio" as const, label: "Studio", icon: Palette },
                  { key: "analytics" as const, label: "Analytics", icon: BarChart3 },
                  { key: "setup" as const, label: "Setup", icon: Sparkles },
                ],
              },
              {
                title: "Intelligence",
                items: [
                  { key: "automations" as const, label: "Rules", icon: Scale },
                  { key: "knowledge" as const, label: "Knowledge", icon: BookOpen },
                  { key: "simulator" as const, label: "Simulator", icon: FlaskConical },
                ],
              },
            ].map((section) => (
              <div key={section.title} className="space-y-0.5">
                <div className="px-2.5 pb-1 text-[11px] font-medium text-slate-400">
                  {section.title}
                </div>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveTab(item.key)}
                      className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors ${
                        active
                          ? "bg-white/[0.1] text-white"
                          : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${active ? "text-[#60a5fa]" : "text-slate-400"}`}
                        strokeWidth={1.75}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="mt-4 space-y-1 border-t border-white/[0.08] pt-3">
            <button
              type="button"
              onClick={() => setActiveTab("credits")}
              className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors ${
                activeTab === "credits"
                  ? "bg-white/[0.1] text-white"
                  : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              <Wallet className="h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
              <span>Credits</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors ${
                activeTab === "settings"
                  ? "bg-white/[0.1] text-white"
                  : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              <Settings className="h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
              <span>Settings</span>
            </button>

            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                aria-expanded={profileMenuOpen}
                onClick={() => setProfileMenuOpen((open) => !open)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2563eb] text-[11px] font-semibold text-white">
                    {(user.email ?? "U").slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[12.5px] font-medium text-white">
                      {user.email?.split("@")[0] ?? "Account"}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">{orgName}</div>
                  </div>
                </div>
                <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div className="absolute bottom-full left-0 right-0 z-30 mb-2 rounded-xl border border-black/[0.08] bg-white p-1.5 text-slate-800 shadow-xl">
                  <div className="border-b border-black/[0.06] px-2.5 py-2">
                    <div className="truncate text-[12.5px] font-semibold text-slate-900">
                      {orgName}
                    </div>
                    <div className="truncate text-[11px] text-slate-500">{user.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("settings");
                      setProfileMenuOpen(false);
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Settings className="h-3.5 w-3.5 text-slate-500" />
                    <span>Settings</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("credits");
                      setProfileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Wallet className="h-3.5 w-3.5 text-slate-500" />
                    <span>Credits & Billing</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      const auth = getFirebaseAuth();
                      if (auth) void signOut(auth);
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-black/[0.06] px-2.5 py-2 text-left text-[12.5px] font-medium text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Main Content (scrolls independently of fixed sidebar) */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-black/[0.06] bg-white/35 px-5">
            <div>
              <h1 className="text-[16px] font-semibold text-[var(--text-primary)]">{orgName}</h1>
              <p className="text-[11.5px] text-[var(--text-muted)]">
                {user.email} {orgId ? `· ${orgId}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const auth = getFirebaseAuth();
                if (auth) void signOut(auth);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-3 text-[12px] font-medium text-slate-700 md:hidden"
            >
              <LogOut className="h-3.5 w-3.5" />
              Log out
            </button>
          </header>

          <main className={`min-h-0 flex-1 ${activeTab === "inbox" ? "overflow-hidden p-0" : "overflow-y-auto p-5"}`}>
            {activeTab === "setup" && (
              <OnboardingWizard
                businessName={orgName}
                onFinishToInbox={() => setActiveTab("overview")}
                onOpenKnowledge={() => setActiveTab("knowledge")}
                onOpenAutomations={() => setActiveTab("automations")}
              />
            )}

            {activeTab === "overview" && (
              <OverviewBentoView
                orgName={orgName}
                rules={rules}
                leadsCount={leads.length}
                unreadCount={PREVIEW_MESSAGES.filter((m) => m.unread).length}
                onOpenInbox={() => setActiveTab("inbox")}
                onOpenCredits={() => setActiveTab("credits")}
                onOpenWhatsApp={() => setActiveTab("whatsapp")}
                onOpenInstagram={() => setActiveTab("instagram")}
              />
            )}

            {activeTab === "inbox" && <UnifiedInboxView />}

            {activeTab === "automations" && (
              <AutomationsView
                rules={rules}
                onToggleRule={(id) =>
                  setRules((prev) => prev.map((r) => (r.id === id ? { ...r, active: !r.active } : r)))
                }
                onUpdateMode={(id, nextMode: AutomationMode) =>
                  setRules((prev) => prev.map((r) => (r.id === id ? { ...r, mode: nextMode } : r)))
                }
                onAddRule={(rule) => setRules((prev) => [rule, ...prev])}
              />
            )}

            {activeTab === "whatsapp" && <WhatsAppHubView />}

            {activeTab === "instagram" && <InstagramAutoDmView />}

            {activeTab === "catalog" && <CatalogView />}

            {activeTab === "orders" && <OrdersView />}

            {activeTab === "bookings" && <BookingsView />}

            {activeTab === "analytics" && <GrowthAnalyticsView />}

            {activeTab === "simulator" && <SimulatorView rules={rules} />}

            {activeTab === "studio" && <StudioView />}

            {activeTab === "knowledge" && (
              <KnowledgeView
                brandName={orgName}
                brandKit={brandKit}
                onUpdate={setBrandKit}
              />
            )}

            {activeTab === "leads" && (
              <LeadsView
                leads={leads}
                onAddLead={(lead) => setLeads((prev) => [lead, ...prev])}
                onUpdateStage={(id, stage) =>
                  setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, stage } : l)))
                }
                onDeleteLead={(id) => setLeads((prev) => prev.filter((l) => l.id !== id))}
              />
            )}

            {activeTab === "credits" && <CreditsView />}

            {activeTab === "settings" && (
              <SettingsView
                orgName={orgName}
                firebaseConfigured={true}
                onOrgNameUpdated={setOrgName}
                onConnectChannel={(ch) => {
                  if (ch === "WhatsApp") setActiveTab("whatsapp");
                  else if (ch === "Instagram") setActiveTab("instagram");
                  else if (ch === "Facebook") {
                    window.location.href = "/api/meta/oauth/start?provider=Facebook";
                  }
                }}
                onOpenSimulator={() => setActiveTab("simulator")}
              />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
