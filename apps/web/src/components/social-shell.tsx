"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { FirebaseAuthModal } from "@/components/firebase-auth-modal";
import { getFirebaseAuth, initFirebaseAnalytics } from "@/lib/firebase-client";
import { listOrgBrands, saveBrandKit, saveOrgBrand, saveOrgPost } from "@/lib/firestore-repo";
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck,
  Check,
  ChevronDown,
  Clock,
  FlaskConical,
  Inbox,
  LayoutGrid,
  Link2,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  MessageSquareHeart,
  Moon,
  Package,
  Palette,
  Plus,
  Scale,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  Target,
  UserCircle2,
  Wallet,
  X,
} from "lucide-react";
import { AnalyticsView } from "@/components/analytics-view";
import { AutomationsView } from "@/components/automations-view";
import { BillingTeamView } from "@/components/billing-team-view";
import { BookingsView } from "@/components/bookings-view";
import { CatalogView } from "@/components/catalog-view";
import { CreditsView } from "@/components/credits-view";
import { GrowthAnalyticsView } from "@/components/growth-analytics-view";
import { InstagramAutoDmView } from "@/components/instagram-autodm-view";
import { KnowledgeView } from "@/components/knowledge-view";
import { OrdersView } from "@/components/orders-view";
import { OverviewBentoView } from "@/components/overview-bento-view";
import { SettingsView } from "@/components/settings-view";
import { SimulatorView } from "@/components/simulator-view";
import { StudioView } from "@/components/studio-view";
import { ConnectWizardModal } from "@/components/connect-wizard-modal";
import { DailyAutopilotView } from "@/components/daily-autopilot-view";
import { LeadsView } from "@/components/leads-view";
import { MediaLibraryView } from "@/components/media-library-view";
import { PlatformIcon } from "@/components/platform-icon";
import { PostComposer, type ComposedPostPayload } from "@/components/post-composer";
import { PosterStudio } from "@/components/poster-studio";
import { QueueView, type PreviewQueueJob } from "@/components/queue-view";
import { SaasPanelsView, type PanelTier } from "@/components/saas-panels-view";
import { UnifiedInboxView } from "@/components/unified-inbox-view";
import { WhatsAppHubView } from "@/components/whatsapp-hub-view";
import { buildDefaultBrandKit, type BrandKit } from "@/lib/brand-kit-types";
import { INITIAL_PREVIEW_MEDIA, type MediaAsset } from "@/lib/media-types";
import {
  buildPublishIdempotencyKey,
  computeBackoffMs,
  type AutomationMode,
  type AutomationRule,
  type SupportedPlatformName,
} from "@social/core";
import {
  PREVIEW_APPROVALS,
  PREVIEW_BRANDS,
  PREVIEW_LEADS,
  PREVIEW_MESSAGES,
  PREVIEW_POSTS,
  TIME_SLOTS,
  WEEK_DAYS,
  type PreviewApproval,
  type PreviewLead,
  type PreviewPost,
} from "@/lib/preview-data";

type NavKey =
  | "overview"
  | "whatsapp"
  | "instagram"
  | "calendar"
  | "autopilot"
  | "poster"
  | "brandkit"
  | "studio"
  | "media"
  | "approvals"
  | "queue"
  | "inbox"
  | "automations"
  | "catalog"
  | "orders"
  | "bookings"
  | "simulator"
  | "leads"
  | "analytics"
  | "accounts"
  | "billing"
  | "credits"
  | "settings";

interface SocialShellProps {
  firebaseConfigured: boolean;
  missingFirebaseKeys: string[];
  metaApiVersion: string;
  metaConfigured: boolean;
  appUrl: string;
}

interface NavItemDef {
  key: NavKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

const NAV_SECTIONS: Array<{ title: string; items: NavItemDef[] }> = [
  {
    title: "Engage",
    items: [
      { key: "overview", label: "Overview", icon: LayoutGrid },
      { key: "inbox", label: "Inbox", icon: Inbox, badge: 2 },
      { key: "whatsapp", label: "WhatsApp", icon: MessageCircle },
      { key: "instagram", label: "Instagram", icon: MessageSquareHeart },
    ],
  },
  {
    title: "Growth",
    items: [
      { key: "leads", label: "Leads", icon: Target },
      { key: "bookings", label: "Bookings", icon: CalendarCheck },
      { key: "catalog", label: "Catalog", icon: Package },
      { key: "orders", label: "Orders", icon: ShoppingBag },
      { key: "studio", label: "Studio", icon: Palette },
      { key: "analytics", label: "Analytics", icon: BarChart3 },
      { key: "accounts", label: "Channels", icon: Link2 },
    ],
  },
  {
    title: "Intelligence",
    items: [
      { key: "automations", label: "Rules", icon: Scale },
      { key: "brandkit", label: "Knowledge", icon: BookOpen },
      { key: "simulator", label: "Simulator", icon: FlaskConical },
    ],
  },
  {
    title: "Workspace",
    items: [
      { key: "credits", label: "Credits", icon: Wallet },
      { key: "settings", label: "Settings", icon: Settings },
    ],
  },
];

const NAV_ITEMS: NavItemDef[] = NAV_SECTIONS.flatMap((s) => s.items);

const STATUS_BADGE: Record<PreviewPost["status"], { label: string; cls: string }> = {
  scheduled: { label: "Scheduled", cls: "bg-emerald-50 text-emerald-700 border-emerald-200/70" },
  pending_approval: { label: "Approval", cls: "bg-violet-50 text-violet-700 border-violet-200/70" },
  draft: { label: "Draft", cls: "bg-slate-100 text-slate-600 border-slate-200/80" },
  manual_publish_required: { label: "Manual", cls: "bg-amber-50 text-amber-700 border-amber-200/80" },
};

export function SocialShell({
  firebaseConfigured,
  missingFirebaseKeys,
  metaApiVersion,
  metaConfigured,
  appUrl,
}: SocialShellProps) {
  const [activeNav, setActiveNav] = useState<NavKey>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [brands, setBrands] = useState(PREVIEW_BRANDS);
  const [selectedBrandId, setSelectedBrandId] = useState(PREVIEW_BRANDS[0]?.id ?? "brand-aurora");
  const [brandMenuOpen, setBrandMenuOpen] = useState(false);
  const [createBrandOpen, setCreateBrandOpen] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [newBrandIndustry, setNewBrandIndustry] = useState("Retail");
  const [newBrandColor, setNewBrandColor] = useState("#5b46e8");
  const [copiedCaptionId, setCopiedCaptionId] = useState<string | null>(null);
  const [calendarMode, setCalendarMode] = useState<"week" | "month">("week");
  const [searchQuery, setSearchQuery] = useState("");
  const [approvals, setApprovals] = useState<PreviewApproval[]>(PREVIEW_APPROVALS);
  const [selectedPost, setSelectedPost] = useState<PreviewPost | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [studioPrompt, setStudioPrompt] = useState("");
  const [studioLanguage, setStudioLanguage] = useState<"en" | "te" | "hi">("en");
  const [studioKind, setStudioKind] = useState<"caption" | "hooks" | "hashtags" | "reel_script">("caption");
  const [studioTab, setStudioTab] = useState<"copy" | "poster">("copy");
  const [studioNotice, setStudioNotice] = useState<string | null>(null);
  const [studioLoading, setStudioLoading] = useState(false);
  const [studioDraft, setStudioDraft] = useState<string>("");
  const [selectedThreadId, setSelectedThreadId] = useState(PREVIEW_MESSAGES[0]?.id ?? "msg-1");
  const [themeMode, setThemeMode] = useState<"light" | "dark">("light");
  const [localPosts, setLocalPosts] = useState<PreviewPost[]>(PREVIEW_POSTS);
  const [leads, setLeads] = useState<PreviewLead[]>(PREVIEW_LEADS);
  const [automationRules, setAutomationRules] = useState<AutomationRule[]>([
    {
      id: "rule-checkup",
      name: "Checkup slot enquiry",
      active: true,
      platform: "Instagram",
      mode: "approval_required",
      matchType: "contains",
      keywords: ["checkup", "slots", "timings"],
      excludeTerms: ["spam"],
      publicReplyTemplate: "Thanks for reaching out — we have drafted available timings for review.",
      privateReplyTemplate: "Share your preferred day to check Saturday clinic slots.",
      cooldownMinutes: 60,
      dailyCap: 50,
      createLead: true,
    },
    {
      id: "rule-aligners",
      name: "Aligner consultation DM",
      active: true,
      platform: "Facebook",
      mode: "suggest_only",
      matchType: "contains",
      keywords: ["aligner", "braces", "consultation"],
      excludeTerms: [],
      publicReplyTemplate: "We can share consultation details right away.",
      privateReplyTemplate: "Our clinic desk can confirm available consultation slots.",
      cooldownMinutes: 120,
      dailyCap: 30,
      createLead: true,
    },
  ]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>(INITIAL_PREVIEW_MEDIA);
  const [composerInitialMediaId, setComposerInitialMediaId] = useState<string | null>(null);
  const [platformFilter, setPlatformFilter] = useState<"All" | SupportedPlatformName>("All");
  const [statusFilter, setStatusFilter] = useState<"All" | PreviewPost["status"]>("All");
  const [draggingPostId, setDraggingPostId] = useState<string | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [calendarToast, setCalendarToast] = useState<string | null>(null);
  const [oauthFeedback, setOauthFeedback] = useState<string | null>(null);
  const [connectWizardOpen, setConnectWizardOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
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
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);
  const [panelTier, setPanelTier] = useState<PanelTier>("agency_admin");
  const [posterHeadlineSeed, setPosterHeadlineSeed] = useState<string>("");
  const [brandKits, setBrandKits] = useState<Record<string, BrandKit>>(() =>
    Object.fromEntries(
      PREVIEW_BRANDS.map((b) => [b.id, buildDefaultBrandKit(b.id, b.name, b.color)])
    )
  );

  useEffect(() => {
    void initFirebaseAnalytics();
    const auth = getFirebaseAuth();
    if (!auth) return;
    return onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (!user) {
        setActiveOrgId(null);
        return;
      }
      // Bootstrap tenant organization server-side using verified Bearer ID token
      void (async () => {
        try {
          const idToken = await user.getIdToken();
          const res = await fetch("/api/org/bootstrap", {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (!res.ok) return;
          const data = (await res.json()) as { organizationId?: string };
          if (!data.organizationId) return;
          setActiveOrgId(data.organizationId);
          const remoteBrands = await listOrgBrands(data.organizationId);
          if (remoteBrands.length > 0) {
            setBrands(
              remoteBrands.map((b) => ({
                id: b.id,
                name: b.name,
                industry: b.industry,
                connectedCount: 0,
                initials: b.initials,
                color: b.color,
              }))
            );
            setSelectedBrandId(remoteBrands[0]!.id);
          }
        } catch {
          // Keep UI usable in Preview mode if Firestore isn't reachable yet
        }
      })();
    });
  }, []);

  // Keyboard accessibility: Escape closes any open modal/drawer
  useEffect(() => {
    // Auto-resume Connect All wizard when returning from official OAuth redirect
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "accounts") {
      setActiveNav("accounts");
    }
    if (params.get("wizard") === "1") {
      setConnectWizardOpen(true);
    }
    const oauthResult = params.get("oauth");
    const oauthProvider = params.get("provider") || "platform";
    if (oauthResult === "state_verified") {
      setOauthFeedback(
        `${oauthProvider} login returned safely (state verified). Live token exchange activates once provider App Secret and Firebase Admin keys are complete.`
      );
    } else if (oauthResult === "cancelled") {
      setOauthFeedback(`${oauthProvider} login was cancelled. You can retry or skip to the next platform.`);
    } else if (oauthResult === "invalid_state") {
      setOauthFeedback(`${oauthProvider} security check failed. Please start the connection again.`);
    }
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (selectedPost) setSelectedPost(null);
      else if (composerOpen) setComposerOpen(false);
      else if (connectWizardOpen) setConnectWizardOpen(false);
      else if (authModalOpen) setAuthModalOpen(false);
      else if (createBrandOpen) setCreateBrandOpen(false);
      else if (profileMenuOpen) setProfileMenuOpen(false);
      else if (brandMenuOpen) setBrandMenuOpen(false);
      else if (mobileMenuOpen) setMobileMenuOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedPost, composerOpen, connectWizardOpen, authModalOpen, createBrandOpen, profileMenuOpen, brandMenuOpen, mobileMenuOpen]);
  const [queueJobs, setQueueJobs] = useState<PreviewQueueJob[]>(() =>
    PREVIEW_POSTS.filter((p) => p.status === "scheduled" || p.status === "manual_publish_required").map((p) => ({
      id: `job-${p.id}`,
      postId: p.id,
      title: p.title,
      platform: p.platform,
      scheduledLabel: `${p.dayLabel} · ${p.timeLabel} IST`,
      idempotencyKey: buildPublishIdempotencyKey({
        organizationId: "preview-org",
        postId: p.id,
        platform: p.platform,
        scheduledIso: `${p.dayLabel}-${p.timeLabel}`.replace(/\s+/g, ""),
      }),
      status: "pending",
      attempts: 0,
      maxAttempts: 3,
    }))
  );

  const activeBrand = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) ?? brands[0]!,
    [brands, selectedBrandId]
  );

  const activeBrandKit = useMemo(
    () =>
      brandKits[activeBrand.id] ??
      buildDefaultBrandKit(activeBrand.id, activeBrand.name, activeBrand.color),
    [brandKits, activeBrand]
  );

  const pendingApprovalCount = useMemo(
    () => approvals.filter((a) => a.status === "pending").length,
    [approvals]
  );

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return localPosts.filter((p) => {
      if (platformFilter !== "All" && p.platform !== platformFilter) return false;
      if (statusFilter !== "All" && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.caption.toLowerCase().includes(q) ||
        p.platform.toLowerCase().includes(q)
      );
    });
  }, [localPosts, searchQuery, platformFilter, statusFilter]);

  // Keep selectedThreadId reference alive for Overview -> Inbox jump
  void selectedThreadId;

  function toggleThemeMode() {
    const next = themeMode === "light" ? "dark" : "light";
    setThemeMode(next);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = next;
    }
  }

  function handleRescheduleDrop(postId: string, rowIdx: 0 | 1 | 2 | 3, colIdx: number) {
    const targetDay = WEEK_DAYS[colIdx] ?? WEEK_DAYS[0]!;
    const targetTime = TIME_SLOTS[rowIdx] ?? "9 AM";
    const movingPost = localPosts.find((p) => p.id === postId);
    setDraggingPostId(null);
    setDragOverSlot(null);
    if (!movingPost) return;
    if (movingPost.slotRow === rowIdx && movingPost.colIndex === colIdx) return;

    setLocalPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, slotRow: rowIdx, colIndex: colIdx, dayLabel: targetDay, timeLabel: targetTime }
          : p
      )
    );
    setQueueJobs((prev) =>
      prev.map((j) =>
        j.postId === postId
          ? {
              ...j,
              scheduledLabel: `${targetDay} · ${targetTime} IST`,
              idempotencyKey: buildPublishIdempotencyKey({
                organizationId: "preview-org",
                postId,
                platform: j.platform,
                scheduledIso: `${targetDay}-${targetTime}`.replace(/\s+/g, ""),
              }),
            }
          : j
      )
    );
    setCalendarToast(`Moved "${movingPost.title}" to ${targetDay} · ${targetTime} IST`);
  }

  function handleRunQueueTick() {
    setQueueJobs((prev) =>
      prev.map((j) =>
        j.status === "pending" || j.status === "retrying"
          ? { ...j, status: "completed", attempts: j.attempts + 1, lastError: undefined }
          : j
      )
    );
  }

  function handleSimulateRateLimit(jobId: string) {
    setQueueJobs((prev) =>
      prev.map((j) => {
        if (j.id !== jobId) return j;
        const nextAttempts = j.attempts + 1;
        const delaySec = Math.round(computeBackoffMs(nextAttempts) / 1000);
        if (nextAttempts >= j.maxAttempts) {
          return {
            ...j,
            status: "failed",
            attempts: nextAttempts,
            lastError: "Max retries reached (HTTP 429 rate limit)",
          };
        }
        return {
          ...j,
          status: "retrying",
          attempts: nextAttempts,
          lastError: `HTTP 429 — retrying in ${delaySec}s`,
        };
      })
    );
  }

  function handleRetryJob(jobId: string) {
    setQueueJobs((prev) =>
      prev.map((j) =>
        j.id === jobId ? { ...j, status: "pending", attempts: 0, lastError: undefined } : j
      )
    );
  }

  function handleCancelJob(jobId: string) {
    setQueueJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, status: "cancelled" } : j))
    );
  }

  async function handleStartMetaOAuth(mode: "instagram_login" | "facebook_login") {
    setOauthFeedback("Checking Meta OAuth configuration...");
    try {
      const res = await fetch(`/api/meta/oauth/start?mode=${mode}`);
      const data = (await res.json()) as { status?: string; authorizeUrl?: string; message?: string };
      if (data.status === "ready" && data.authorizeUrl) {
        window.location.href = data.authorizeUrl;
        return;
      }
      setOauthFeedback(data.message ?? "Meta OAuth credentials are not configured yet.");
    } catch {
      setOauthFeedback("Could not reach /api/meta/oauth/start.");
    }
  }

  function handleCreateBrand() {
    const clean = newBrandName.trim();
    if (clean.length < 2) return;
    const initials = clean
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("");
    const id = `brand-${Date.now()}`;
    setBrands((prev) => [
      ...prev,
      {
        id,
        name: clean,
        industry: newBrandIndustry,
        connectedCount: 0,
        initials: initials || "BR",
        color: newBrandColor,
      },
    ]);
    setBrandKits((prev) => ({
      ...prev,
      [id]: buildDefaultBrandKit(id, clean, newBrandColor),
    }));
    setSelectedBrandId(id);
    setNewBrandName("");
    setCreateBrandOpen(false);
    setBrandMenuOpen(false);
    if (activeOrgId) {
      void saveOrgBrand(activeOrgId, {
        id,
        organizationId: activeOrgId,
        name: clean,
        industry: newBrandIndustry,
        color: newBrandColor,
        initials: initials || "BR",
        createdAt: new Date().toISOString(),
      }).catch(() => {});
    }
    setCalendarToast(
      activeOrgId
        ? `Created & saved brand "${clean}" to Firestore`
        : `Created brand "${clean}" with its own Brand Kit`
    );
  }

  function handleCopyManualCaption(post: PreviewPost) {
    void navigator.clipboard?.writeText(post.caption);
    setCopiedCaptionId(post.id);
    setTimeout(() => setCopiedCaptionId(null), 1800);
  }

  function handleMarkManuallyPublished(postId: string) {
    setLocalPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, status: "scheduled" } : p))
    );
    setSelectedPost(null);
    setCalendarToast("Marked as manually confirmed (never labeled auto-published)");
  }

  function handleApprovalAction(id: string, nextStatus: "approved" | "changes_requested") {
    const target = approvals.find((a) => a.id === id);
    setApprovals((prev) => prev.map((a) => (a.id === id ? { ...a, status: nextStatus } : a)));
    if (target) {
      setLocalPosts((prev) =>
        prev.map((p) =>
          p.title === target.title
            ? { ...p, status: nextStatus === "approved" ? "scheduled" : "draft" }
            : p
        )
      );
    }
  }

  async function handleGenerateDraft() {
    const topic = studioPrompt.trim() || "Weekend consultation slots";
    setStudioLoading(true);
    setStudioNotice(null);
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName: activeBrand.name,
          industry: activeBrand.industry,
          topic,
          language: studioLanguage,
          kind: studioKind,
        }),
      });
      const data = (await res.json()) as {
        output?: string;
        notice?: string;
        mode?: string;
        promptVersion?: string;
      };
      if (data.output) {
        setStudioDraft(data.output);
        setStudioNotice(
          data.notice ??
            `Generated via ${data.mode ?? "ai"} (${data.promptVersion ?? "v1"}). Always review facts before publishing.`
        );
      }
    } catch {
      setStudioNotice("Could not reach /api/ai/generate.");
    } finally {
      setStudioLoading(false);
    }
  }

  function handleComposedPostSubmit(payload: ComposedPostPayload) {
    const dayIdx = Math.max(0, WEEK_DAYS.indexOf(payload.dayLabel));
    const slotRow: 0 | 1 | 2 | 3 = payload.timeLabel.startsWith("9:")
      ? 0
      : payload.timeLabel.startsWith("12:")
        ? 1
        : payload.timeLabel.startsWith("3:")
          ? 2
          : 3;

    const newItems: PreviewPost[] = payload.platforms.map((platform, idx) => ({
      id: `draft-${Date.now()}-${idx}`,
      brandId: activeBrand.id,
      title: payload.title,
      caption: payload.platformCaptions[platform] || payload.sharedCaption || "Draft caption awaiting review.",
      platform,
      dayLabel: payload.dayLabel,
      timeLabel: payload.timeLabel,
      slotRow,
      colIndex: dayIdx,
      status: payload.intent,
      toneClass:
        payload.intent === "pending_approval"
          ? "bg-violet-50/90 border-violet-200/70"
          : "bg-slate-50/90 border-slate-200/80",
    }));

    setLocalPosts((prev) => [...prev, ...newItems]);

    if (activeOrgId) {
      for (const item of newItems) {
        void saveOrgPost(activeOrgId, {
          id: item.id,
          organizationId: activeOrgId,
          brandId: item.brandId,
          title: item.title,
          caption: item.caption,
          platform: item.platform,
          dayLabel: item.dayLabel,
          timeLabel: item.timeLabel,
          status: item.status,
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
      }
    }

    if (payload.intent === "pending_approval") {
      setApprovals((prev) => [
        {
          id: `apr-${Date.now()}`,
          title: payload.title,
          platform: payload.platforms.join(", "),
          author: "Workspace owner",
          scheduledFor: `${payload.dayLabel}, ${payload.timeLabel} IST`,
          status: "pending",
        },
        ...prev,
      ]);
    }

    if (payload.mediaIds.length > 0) {
      setMediaAssets((prev) =>
        prev.map((m) =>
          payload.mediaIds.includes(m.id) ? { ...m, usageCount: m.usageCount + 1 } : m
        )
      );
    }

    setComposerInitialMediaId(null);
    setActiveNav(payload.intent === "pending_approval" ? "approvals" : "calendar");
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0b162c] p-3.5 text-slate-200">
      <div className="mb-4 flex items-center justify-between px-1.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2563eb] text-[13px] font-bold text-white">
            S
          </div>
          <div className="text-[16px] font-semibold tracking-tight text-white">
            Social<span className="text-[#3b82f6]">.</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          setActiveNav("simulator");
          setMobileMenuOpen(false);
        }}
        className="mb-4 flex h-9 w-full items-center justify-between rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 text-[12.5px] text-slate-300 transition-colors hover:bg-white/[0.08]"
      >
        <span className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-slate-400" />
          <span>Ask or command</span>
        </span>
        <kbd className="rounded border border-white/[0.12] bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
          ⌘K
        </kbd>
      </button>

      <nav className="flex-1 space-y-4 overflow-y-auto pr-1" aria-label="Workspace navigation">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-0.5">
            <div className="px-2.5 pb-1 text-[11px] font-medium text-slate-400">
              {section.title}
            </div>
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.key;
              const badge =
                item.key === "approvals"
                  ? pendingApprovalCount
                  : item.key === "inbox"
                    ? PREVIEW_MESSAGES.filter((m) => m.unread).length
                    : undefined;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex h-9 w-full items-center justify-between rounded-lg px-2.5 text-[13px] font-medium transition-colors ${
                    isActive
                      ? "bg-white/[0.1] text-white"
                      : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-[#60a5fa]" : "text-slate-400"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badge !== undefined && badge > 0 && (
                    <span className="font-mono text-[11px] font-medium text-slate-400 tabular-nums">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
        {firebaseUser?.email?.toLowerCase() === "madicharlapraveen@gmail.com" && (
          <div className="space-y-0.5 pt-2">
            <a
              href="/superadmin"
              className="flex h-9 w-full items-center gap-2.5 rounded-lg border border-blue-400/30 bg-blue-500/15 px-2.5 text-[13px] font-medium text-blue-200 transition-colors hover:bg-blue-500/25"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Super Admin</span>
            </a>
          </div>
        )}
      </nav>

      <div className="mt-4 space-y-3 border-t border-white/[0.08] pt-3">
        <div className="relative">
          <button
            type="button"
            onClick={() => setBrandMenuOpen((open) => !open)}
            className="flex w-full items-center justify-between rounded-xl border border-white/[0.1] bg-white/[0.04] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08]"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                style={{ backgroundColor: activeBrand.color }}
              >
                {activeBrand.initials}
              </div>
              <div className="min-w-0">
                <div className="truncate text-[12.5px] font-medium text-white">
                  {activeBrand.name}
                </div>
                <div className="text-[11px] text-slate-400">
                  {activeBrand.connectedCount} accounts connected
                </div>
              </div>
            </div>
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          </button>

          {brandMenuOpen && (
            <div className="glass-card absolute bottom-full left-0 right-0 z-20 mb-2 rounded-xl p-1.5">
              {brands.map((brand) => (
                <button
                  key={brand.id}
                  type="button"
                  onClick={() => {
                    setSelectedBrandId(brand.id);
                    setBrandMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-black/[0.04]"
                >
                  <span className="truncate font-medium text-[var(--text-primary)]">
                    {brand.name}
                  </span>
                  {brand.id === activeBrand.id && (
                    <Check className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
                  )}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setBrandMenuOpen(false);
                  setCreateBrandOpen(true);
                }}
                className="mt-1 flex w-full items-center gap-1.5 rounded-lg border-t border-black/[0.06] px-2.5 py-2 text-left text-[12.5px] font-medium text-[var(--accent-indigo)] hover:bg-indigo-50/70"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add client brand</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="brand-gradient-btn flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 text-[13.5px] font-medium text-white transition-[filter,transform] active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          <span>Create post</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-full overflow-hidden">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      {/* Persistent polite live region for screen-reader announcements */}
      <div role="status" aria-live="polite" className="sr-only">
        {calendarToast ?? ""}
      </div>
      <div className="flex h-full w-full overflow-hidden">
        {/* Desktop Sidebar — locked full height while only main content scrolls */}
        <aside className="hidden h-full w-[252px] shrink-0 bg-[#0b162c] lg:block">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/20 backdrop-blur-[2px]"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="glass-panel relative z-50 h-full w-[268px] border-r border-black/[0.08]">
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Workspace (scrolls independently of fixed sidebar) */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-black/[0.06] bg-white/35 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-black/5 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-[17px] font-semibold tracking-tight text-[var(--text-primary)]">
                  {NAV_ITEMS.find((i) => i.key === activeNav)?.label ?? "Overview"}
                </h1>
                <p className="hidden truncate text-[12px] text-[var(--text-muted)] sm:block">
                  {activeBrand.name} · Asia/Kolkata
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative hidden md:block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="global-post-search"
                  name="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search posts"
                  className="h-9 w-52 rounded-[10px] border border-black/[0.08] bg-white/75 pl-8 pr-3 text-[13px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-indigo)]/50 focus:bg-white"
                />
              </div>

              <button
                type="button"
                onClick={toggleThemeMode}
                className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-black/[0.07] bg-white/70 text-[var(--text-secondary)] transition-colors hover:bg-white"
                aria-label={themeMode === "light" ? "Switch to midnight glass theme" : "Switch to light frost theme"}
                title={themeMode === "light" ? "Midnight glass" : "Light frost"}
              >
                {themeMode === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => setActiveNav("approvals")}
                className="relative flex h-9 w-9 items-center justify-center rounded-[10px] border border-black/[0.07] bg-white/70 text-[var(--text-secondary)] transition-colors hover:bg-white"
                aria-label="Approvals and notifications"
              >
                <Bell className="h-4 w-4" />
                {pendingApprovalCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[var(--accent-magenta)]" />
                )}
              </button>

              {!firebaseUser && (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="hidden h-9 items-center gap-1.5 rounded-[10px] border border-black/[0.08] bg-white/80 px-3 text-[12.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-white sm:inline-flex"
                >
                  <LogIn className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
                  <span>Log in</span>
                </button>
              )}

              {/* Top-Right Profile Avatar Menu */}
              <div ref={profileMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((open) => !open)}
                  aria-label="Open profile menu"
                  aria-expanded={profileMenuOpen}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.1] bg-[linear-gradient(135deg,#e1268c_0%,#6b46f2_100%)] text-[12px] font-semibold text-white shadow-sm transition-[filter] hover:brightness-105"
                >
                  {firebaseUser?.email
                    ? firebaseUser.email.slice(0, 1).toUpperCase()
                    : <UserCircle2 className="h-5 w-5" />}
                </button>

                {profileMenuOpen && (
                  <div className="glass-card absolute right-0 top-full z-30 mt-2 w-60 rounded-2xl p-2">
                    <div className="border-b border-black/[0.06] px-3 py-2.5">
                      <div className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                        {firebaseUser?.displayName || (firebaseUser ? "Signed in" : "Guest preview")}
                      </div>
                      <div className="truncate text-[11.5px] text-[var(--text-muted)]">
                        {firebaseUser?.email || (firebaseConfigured ? "Firebase ready — log in to save" : "Firebase pending")}
                      </div>
                    </div>

                    <div className="mt-1 space-y-0.5">
                      {firebaseUser?.email?.toLowerCase() === "madicharlapraveen@gmail.com" && (
                        <a
                          href="/superadmin"
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-[var(--accent-indigo)] hover:bg-indigo-50/80"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Super Admin Console</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setActiveNav("settings");
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-[var(--text-secondary)] hover:bg-black/[0.04] hover:text-[var(--text-primary)]"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        <span>Settings</span>
                      </button>
                    </div>

                    <div className="mt-1 border-t border-black/[0.06] pt-1">
                      {firebaseUser ? (
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            const auth = getFirebaseAuth();
                            if (auth) void signOut(auth);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-red-600 hover:bg-red-50/80"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>Log out</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            setAuthModalOpen(true);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-[var(--accent-indigo)] hover:bg-indigo-50/80"
                        >
                          <LogIn className="h-3.5 w-3.5" />
                          <span>Log in / Sign up</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main View */}
          <main
            id="main-content"
            tabIndex={-1}
            className={`animate-panel-in min-h-0 flex-1 outline-none ${
              activeNav === "inbox" ? "overflow-hidden p-0" : "overflow-y-auto p-4 sm:p-6"
            }`}
          >
            {activeNav === "overview" && (
              <OverviewBentoView
                orgName={activeBrand?.name ?? "My Business Workspace"}
                rules={automationRules}
                leadsCount={leads.length}
                unreadCount={PREVIEW_MESSAGES.filter((m) => m.unread).length}
                onOpenInbox={() => setActiveNav("inbox")}
                onOpenCredits={() => setActiveNav("credits")}
                onOpenWhatsApp={() => setActiveNav("whatsapp")}
                onOpenInstagram={() => setActiveNav("instagram")}
              />
            )}

            {activeNav === "calendar" && (
              <div className="space-y-5">
                {false && (
                  <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <StatCard label="Scheduled posts" value={`${localPosts.length}`} note="Preview schedule" />
                    <StatCard label="Pending approvals" value={`${pendingApprovalCount}`} note="Awaiting review" />
                    <StatCard label="Unread inbox" value={`${PREVIEW_MESSAGES.filter((m) => m.unread).length}`} note="Sample threads" />
                    <StatCard label="Connected accounts" value="0" note="OAuth not linked yet" />
                  </section>
                )}

                {/* Calendar Card */}
                <section className="glass-card rounded-2xl p-4 sm:p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                        December 21 – 27, 2026
                      </h2>
                      <p className="text-[12px] text-[var(--text-muted)]">
                        Drag any post card to reschedule — local preview syncs straight to the Queue tab
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        id="calendar-status-filter"
                        name="statusFilter"
                        aria-label="Filter by status"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as "All" | PreviewPost["status"])}
                        className="h-8 rounded-[10px] border border-black/[0.08] bg-white/80 px-2.5 text-[12px] font-medium text-[var(--text-secondary)] outline-none"
                      >
                        <option value="All">All statuses</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="pending_approval">Approval</option>
                        <option value="draft">Draft</option>
                        <option value="manual_publish_required">Manual</option>
                      </select>
                      <div className="inline-flex rounded-[10px] border border-black/[0.08] bg-white/70 p-0.5">
                        <button
                          type="button"
                          onClick={() => setCalendarMode("week")}
                          className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                            calendarMode === "week"
                              ? "bg-[var(--text-primary)] text-white"
                              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          Week
                        </button>
                        <button
                          type="button"
                          onClick={() => setCalendarMode("month")}
                          className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                            calendarMode === "month"
                              ? "bg-[var(--text-primary)] text-white"
                              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          List
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Platform Filter Bar */}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(["All", "Instagram", "Facebook", "LinkedIn", "X", "YouTube"] as const).map((pf) => (
                        <button
                          key={pf}
                          type="button"
                          onClick={() => setPlatformFilter(pf)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                            platformFilter === pf
                              ? "border-[var(--accent-indigo)] bg-indigo-50 text-[var(--accent-indigo)]"
                              : "border-black/[0.07] bg-white/75 text-[var(--text-secondary)] hover:bg-white"
                          }`}
                        >
                          {pf !== "All" && <PlatformIcon platform={pf} className="h-3.5 w-3.5" />}
                          <span>{pf}</span>
                        </button>
                      ))}
                    </div>
                    {calendarToast && (
                      <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11.5px] font-medium text-emerald-800">
                        <span>{calendarToast}</span>
                        <button
                          type="button"
                          onClick={() => setCalendarToast(null)}
                          className="text-emerald-700 hover:text-emerald-900"
                          aria-label="Dismiss notification"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {calendarMode === "week" ? (
                    <div className="overflow-x-auto">
                      <div className="min-w-[780px]">
                        <div className="mb-2 grid grid-cols-[56px_repeat(7,1fr)] gap-2 text-center text-[11.5px] font-medium text-[var(--text-muted)]">
                          <div />
                          {WEEK_DAYS.map((day) => (
                            <div key={day} className="py-1">
                              {day}
                            </div>
                          ))}
                        </div>

                        <div className="space-y-2">
                          {TIME_SLOTS.map((slot, rowIdx) => (
                            <div key={slot} className="grid grid-cols-[56px_repeat(7,1fr)] gap-2">
                              <div className="pt-3 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                                {slot}
                              </div>
                              {WEEK_DAYS.map((day, colIdx) => {
                                const matching = filteredPosts.filter(
                                  (p) => p.slotRow === rowIdx && p.colIndex === colIdx
                                );
                                const slotKey = `${rowIdx}-${colIdx}`;
                                const isDropTarget = dragOverSlot === slotKey;
                                return (
                                  <div
                                    key={`${slot}-${day}`}
                                    onDragOver={(e) => {
                                      e.preventDefault();
                                      if (dragOverSlot !== slotKey) setDragOverSlot(slotKey);
                                    }}
                                    onDragLeave={() => {
                                      if (dragOverSlot === slotKey) setDragOverSlot(null);
                                    }}
                                    onDrop={(e) => {
                                      e.preventDefault();
                                      const id = e.dataTransfer.getData("text/plain") || draggingPostId;
                                      if (id) handleRescheduleDrop(id, rowIdx as 0 | 1 | 2 | 3, colIdx);
                                    }}
                                    className={`flex min-h-[96px] flex-col gap-1.5 rounded-xl border p-1.5 transition-colors ${
                                      isDropTarget
                                        ? "border-dashed border-[var(--accent-indigo)] bg-indigo-50/70"
                                        : "border-black/[0.05] bg-slate-50/55"
                                    }`}
                                  >
                                    {matching.map((post) => {
                                      const st = STATUS_BADGE[post.status];
                                      return (
                                        <button
                                          key={post.id}
                                          type="button"
                                          draggable
                                          onDragStart={(e) => {
                                            setDraggingPostId(post.id);
                                            e.dataTransfer.setData("text/plain", post.id);
                                            e.dataTransfer.effectAllowed = "move";
                                          }}
                                          onDragEnd={() => {
                                            setDraggingPostId(null);
                                            setDragOverSlot(null);
                                          }}
                                          onClick={() => setSelectedPost(post)}
                                          className={`flex h-full w-full cursor-grab flex-col justify-between rounded-lg border p-2 text-left transition-colors hover:border-[var(--accent-indigo)]/40 active:cursor-grabbing ${post.toneClass} ${
                                            draggingPostId === post.id ? "opacity-50" : ""
                                          }`}
                                        >
                                          <div>
                                            <div className="mb-1 flex items-center justify-between gap-2">
                                              <span className="flex min-w-0 items-center gap-1.5 truncate text-[10.5px] font-medium text-[var(--text-secondary)]">
                                                <PlatformIcon platform={post.platform} className="h-3.5 w-3.5 shrink-0" />
                                                <span className="truncate">{post.platform}</span>
                                              </span>
                                              <span className="shrink-0 font-mono text-[9.5px] text-[var(--text-muted)] tabular-nums">
                                                {post.timeLabel.replace(" ", "")}
                                              </span>
                                            </div>
                                            <div className="line-clamp-2 text-[12px] font-medium leading-snug text-[var(--text-primary)]">
                                              {post.title}
                                            </div>
                                          </div>
                                          <div className="mt-2">
                                            <span
                                              className={`inline-block rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${st.cls}`}
                                            >
                                              {st.label}
                                            </span>
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="divide-y divide-black/[0.06]">
                      {filteredPosts.map((post) => {
                        const st = STATUS_BADGE[post.status];
                        return (
                          <button
                            key={post.id}
                            type="button"
                            onClick={() => setSelectedPost(post)}
                            className="flex w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-black/[0.02]"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <PlatformIcon platform={post.platform} className="h-4.5 w-4.5 shrink-0" />
                              <div className="min-w-0">
                                <div className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">
                                  {post.title}
                                </div>
                                <div className="text-[12px] text-[var(--text-muted)]">
                                  {post.platform} · {post.dayLabel} at {post.timeLabel}
                                </div>
                              </div>
                            </div>
                            <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium ${st.cls}`}>
                              {st.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                {false && (
                  <>
                    {/* Content Pipeline Strip (inspired by Main dashboard reference) */}
                    <section className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5">
                      <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                        Content pipeline
                      </span>
                      <div className="flex flex-1 flex-wrap items-center justify-around gap-3">
                        {[
                          { label: "Drafts", count: localPosts.filter((p) => p.status === "draft").length, dot: "bg-slate-400" },
                          { label: "Ready for review", count: localPosts.filter((p) => p.status === "pending_approval").length, dot: "bg-violet-500" },
                          { label: "Scheduled", count: localPosts.filter((p) => p.status === "scheduled").length, dot: "bg-emerald-500" },
                          { label: "Manual fallback", count: localPosts.filter((p) => p.status === "manual_publish_required").length, dot: "bg-amber-500" },
                        ].map((step) => (
                          <div key={step.label} className="flex items-center gap-2.5">
                            <span className={`h-2.5 w-2.5 rounded-full ${step.dot}`} />
                            <div className="leading-tight">
                              <div className="text-[11px] text-[var(--text-muted)]">{step.label}</div>
                              <div className="font-mono text-[15px] font-semibold text-[var(--text-primary)] tabular-nums">
                                {step.count}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                    {/* AI Content Studio Quick Card */}
                    <div className="glass-card rounded-2xl p-5 xl:col-span-1">
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--text-primary)]">
                          <Sparkles className="h-4 w-4 text-[var(--accent-indigo)]" />
                          <span>AI Content Studio</span>
                        </div>
                        <select
                          id="studio-quick-lang"
                          name="studioLanguage"
                          aria-label="Draft language"
                          value={studioLanguage}
                          onChange={(e) => setStudioLanguage(e.target.value as "en" | "te" | "hi")}
                          className="rounded-lg border border-black/[0.08] bg-white px-2 py-1 text-[11.5px] font-medium text-[var(--text-secondary)] outline-none"
                        >
                          <option value="en">English</option>
                          <option value="te">Telugu</option>
                          <option value="hi">Hindi</option>
                        </select>
                      </div>
                      <div className="flex gap-2">
                        <input
                          id="studio-quick-prompt"
                          name="studioPrompt"
                          value={studioPrompt}
                          onChange={(e) => setStudioPrompt(e.target.value)}
                          placeholder="Draft a post about weekend checkups"
                          className="h-10 flex-1 rounded-xl border border-black/[0.08] bg-white/90 px-3 text-[13px] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-indigo)]/60"
                        />
                        <button
                          type="button"
                          onClick={handleGenerateDraft}
                          className="brand-gradient-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                          aria-label="Generate local draft preview"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {["Weekend slots", "Festival hours", "FAQ reel"].map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => setStudioPrompt(chip)}
                            className="rounded-full border border-black/[0.07] bg-white/75 px-2.5 py-1 text-[11.5px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-indigo)]/35 hover:text-[var(--text-primary)]"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                      {studioDraft ? (
                        <div className="mt-3 rounded-xl border border-black/[0.06] bg-white/80 p-3 text-[12.5px] leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap">
                          {studioDraft}
                        </div>
                      ) : (
                        <p className="mt-3 text-[12px] text-[var(--text-muted)]">
                          Uses your brand profile and approved facts only. Live AI calls connect in Phase 5.
                        </p>
                      )}
                    </div>

                    {/* Approvals Card */}
                    <div className="glass-card rounded-2xl p-5 xl:col-span-1">
                      <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Approvals</h3>
                        <button
                          type="button"
                          onClick={() => setActiveNav("approvals")}
                          className="text-[12px] font-medium text-[var(--accent-indigo)] hover:underline"
                        >
                          View all
                        </button>
                      </div>
                      <div className="space-y-2.5">
                        {approvals.slice(0, 2).map((item) => (
                          <div key={item.id} className="rounded-xl border border-black/[0.06] bg-white/80 p-3">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-[13px] font-medium text-[var(--text-primary)]">
                                  {item.title}
                                </div>
                                <div className="text-[11.5px] text-[var(--text-muted)]">
                                  {item.platform} · {item.scheduledFor}
                                </div>
                              </div>
                              {item.status !== "pending" && (
                                <span
                                  className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium ${
                                    item.status === "approved"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-amber-50 text-amber-700"
                                  }`}
                                >
                                  {item.status === "approved" ? "Approved" : "Changes"}
                                </span>
                              )}
                            </div>
                            {item.status === "pending" && (
                              <div className="mt-2.5 flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleApprovalAction(item.id, "approved")}
                                  className="rounded-lg bg-[var(--accent-indigo)] px-3 py-1.5 text-[11.5px] font-medium text-white hover:bg-[var(--accent-indigo-hover)]"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApprovalAction(item.id, "changes_requested")}
                                  className="rounded-lg border border-black/[0.08] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[var(--text-secondary)] hover:bg-black/[0.03]"
                                >
                                  Request changes
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Inbox Preview Card */}
                    <div className="glass-card rounded-2xl p-5 xl:col-span-1">
                      <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">Inbox</h3>
                        <button
                          type="button"
                          onClick={() => setActiveNav("inbox")}
                          className="text-[12px] font-medium text-[var(--accent-indigo)] hover:underline"
                        >
                          Open inbox
                        </button>
                      </div>
                      <div className="space-y-2">
                        {PREVIEW_MESSAGES.slice(0, 3).map((msg) => (
                          <button
                            key={msg.id}
                            type="button"
                            onClick={() => {
                              setSelectedThreadId(msg.id);
                              setActiveNav("inbox");
                            }}
                            className="flex w-full items-start justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-black/[0.03]"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                                  {msg.sender}
                                </span>
                                {msg.unread && (
                                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-magenta)]" />
                                )}
                              </div>
                              <div className="truncate text-[12px] text-[var(--text-secondary)]">
                                {msg.snippet}
                              </div>
                            </div>
                            <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                              {msg.timeAgo}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>
                  </>
                )}
              </div>
            )}

            {activeNav === "autopilot" && (
              <DailyAutopilotView
                brandName={activeBrand.name}
                industry={activeBrand.industry}
                brandKit={activeBrandKit}
                onUpdateBrandKit={(next) =>
                  setBrandKits((prev) => ({ ...prev, [activeBrand.id]: next }))
                }
                onOpenInPosterStudio={(headline) => {
                  setPosterHeadlineSeed(headline);
                  setActiveNav("poster");
                }}
                onQueueForApproval={(headline, caption) => {
                  setLocalPosts((prev) => [
                    ...prev,
                    {
                      id: `auto-${Date.now()}`,
                      brandId: activeBrand.id,
                      title: headline,
                      caption,
                      platform: "Instagram",
                      dayLabel: "Sun 27",
                      timeLabel: "9:30 AM",
                      slotRow: 0,
                      colIndex: 6,
                      status: "pending_approval",
                      toneClass: "bg-violet-50/90 border-violet-200/70",
                    },
                  ]);
                  setApprovals((prev) => [
                    {
                      id: `apr-${Date.now()}`,
                      title: headline,
                      platform: "Instagram poster (Daily Auto-Pilot)",
                      author: "Daily Auto-Pilot",
                      scheduledFor: "Next slot after approval",
                      status: "pending",
                    },
                    ...prev,
                  ]);
                }}
              />
            )}

            {activeNav === "poster" && (
              <PosterStudio
                key={`${activeBrand.id}-${posterHeadlineSeed}`}
                brandName={activeBrand.name}
                brandKit={activeBrandKit}
                initialHeadline={posterHeadlineSeed || undefined}
                onAttachRenderedPoster={(asset) => {
                  setMediaAssets((prev) => [asset, ...prev]);
                  setComposerInitialMediaId(asset.id);
                  setComposerOpen(true);
                }}
              />
            )}

            {activeNav === "brandkit" && (
              <KnowledgeView
                brandName={activeBrand.name}
                brandKit={activeBrandKit}
                onUpdate={(next) => {
                  setBrandKits((prev) => ({ ...prev, [activeBrand.id]: next }));
                  if (activeOrgId) {
                    void saveBrandKit(activeOrgId, activeBrand.id, next).catch(() => {});
                  }
                }}
              />
            )}

            {activeNav === "billing" && (
              <div className="space-y-6">
                <SaasPanelsView
                  tier={panelTier}
                  onChangeTier={setPanelTier}
                  activeBrandName={activeBrand.name}
                  pendingApprovalCount={pendingApprovalCount}
                  onOpenApprovals={() => setActiveNav("approvals")}
                />
                <BillingTeamView />
              </div>
            )}

            {activeNav === "studio" && <StudioView />}

            {activeNav === "studio" && false && (
              <div className="space-y-4">
                {/* Sub-tab switcher: Copy AI vs Poster Studio */}
                <div className="inline-flex rounded-xl border border-black/[0.08] bg-white/75 p-1">
                  <button
                    type="button"
                    onClick={() => setStudioTab("copy")}
                    className={`rounded-lg px-4 py-1.5 text-[13px] font-medium transition-colors ${
                      studioTab === "copy"
                        ? "bg-[var(--text-primary)] text-white"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    Caption & script AI
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudioTab("poster")}
                    className={`rounded-lg px-4 py-1.5 text-[13px] font-medium transition-colors ${
                      studioTab === "poster"
                        ? "bg-[var(--text-primary)] text-white"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    Poster Studio
                  </button>
                </div>

                {studioTab === "copy" ? (
                  <section className="glass-card max-w-3xl rounded-2xl p-6">
                    <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                      Grounded AI Content Studio
                    </h2>
                    <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                      Generate editable drafts in English, Telugu, or Hindi for {activeBrand.name} without inventing prices, offers, or medical claims.
                    </p>
                    <div className="mt-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-1.5">
                          {(["en", "te", "hi"] as const).map((lang) => (
                            <button
                              key={lang}
                              type="button"
                              onClick={() => setStudioLanguage(lang)}
                              className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-medium ${
                                studioLanguage === lang
                                  ? "border-[var(--accent-indigo)] bg-indigo-50 text-[var(--accent-indigo)]"
                                  : "border-black/[0.08] bg-white text-[var(--text-secondary)]"
                              }`}
                            >
                              {lang === "en" ? "English" : lang === "te" ? "Telugu" : "Hindi"}
                            </button>
                          ))}
                        </div>
                        <select
                          id="studio-kind-select"
                          name="studioKind"
                          aria-label="Content format"
                          value={studioKind}
                          onChange={(e) =>
                            setStudioKind(
                              e.target.value as "caption" | "hooks" | "hashtags" | "reel_script"
                            )
                          }
                          className="h-9 rounded-xl border border-black/[0.08] bg-white px-3 text-[12.5px] font-medium text-[var(--text-secondary)] outline-none"
                        >
                          <option value="caption">Post caption</option>
                          <option value="hooks">Opening hooks</option>
                          <option value="hashtags">Hashtags</option>
                          <option value="reel_script">Reel script</option>
                        </select>
                      </div>

                      <textarea
                        id="studio-main-prompt"
                        name="studioMainPrompt"
                        value={studioPrompt}
                        onChange={(e) => setStudioPrompt(e.target.value)}
                        rows={3}
                        placeholder="Describe the update, FAQ, or announcement (approved facts only)"
                        className="w-full rounded-xl border border-black/[0.08] bg-white/90 p-3 text-[13.5px] outline-none focus:border-[var(--accent-indigo)]/60"
                      />
                      <button
                        type="button"
                        disabled={studioLoading}
                        onClick={() => void handleGenerateDraft()}
                        className="brand-gradient-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13.5px] font-medium text-white disabled:opacity-60"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>{studioLoading ? "Generating..." : "Generate draft"}</span>
                      </button>

                      {studioNotice && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-[12px] text-amber-900">
                          {studioNotice}
                        </div>
                      )}

                      {studioDraft && (
                        <textarea
                          id="studio-output-draft"
                          name="studioOutput"
                          value={studioDraft}
                          onChange={(e) => setStudioDraft(e.target.value)}
                          rows={6}
                          className="w-full rounded-xl border border-black/[0.08] bg-white p-3 text-[13.5px] leading-relaxed outline-none"
                        />
                      )}
                    </div>
                  </section>
                ) : (
                  <PosterStudio
                    brandName={activeBrand.name}
                    onAttachRenderedPoster={(asset) => {
                      setMediaAssets((prev) => [asset, ...prev]);
                      setComposerInitialMediaId(asset.id);
                      setComposerOpen(true);
                    }}
                  />
                )}
              </div>
            )}

            {activeNav === "approvals" && (
              <section className="glass-card rounded-2xl p-5">
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                  Approval queue
                </h2>
                <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
                  Client approvers only see their assigned brand once Firebase auth is enabled.
                </p>
                <div className="mt-4 space-y-3">
                  {approvals.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-black/[0.06] bg-white/85 p-4"
                    >
                      <div>
                        <div className="text-[14px] font-medium text-[var(--text-primary)]">
                          {item.title}
                        </div>
                        <div className="text-[12px] text-[var(--text-muted)]">
                          {item.platform} · Created by {item.author} · {item.scheduledFor}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.status === "pending" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApprovalAction(item.id, "approved")}
                              className="rounded-lg bg-[var(--accent-indigo)] px-3.5 py-2 text-[12.5px] font-medium text-white hover:bg-[var(--accent-indigo-hover)]"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApprovalAction(item.id, "changes_requested")}
                              className="rounded-lg border border-black/[0.08] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[var(--text-secondary)]"
                            >
                              Request changes
                            </button>
                          </>
                        ) : (
                          <span
                            className={`rounded-lg px-2.5 py-1 text-[12px] font-medium ${
                              item.status === "approved"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {item.status === "approved" ? "Approved" : "Changes requested"}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {activeNav === "queue" && (
              <QueueView
                jobs={queueJobs}
                firebaseConfigured={firebaseConfigured}
                onRunTick={handleRunQueueTick}
                onSimulateRateLimit={handleSimulateRateLimit}
                onRetryJob={handleRetryJob}
                onCancelJob={handleCancelJob}
              />
            )}

            {activeNav === "inbox" && <UnifiedInboxView />}

            {activeNav === "leads" && (
              <LeadsView
                leads={leads}
                onAddLead={(lead) => setLeads((prev) => [lead, ...prev])}
                onUpdateStage={(id, stage) =>
                  setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, stage } : l)))
                }
                onDeleteLead={(id) => setLeads((prev) => prev.filter((l) => l.id !== id))}
              />
            )}

            {activeNav === "automations" && (
              <AutomationsView
                rules={automationRules}
                onToggleRule={(id) =>
                  setAutomationRules((prev) =>
                    prev.map((r) => (r.id === id ? { ...r, active: !r.active } : r))
                  )
                }
                onUpdateMode={(id, mode: AutomationMode) =>
                  setAutomationRules((prev) =>
                    prev.map((r) => (r.id === id ? { ...r, mode } : r))
                  )
                }
                onAddRule={(rule) => setAutomationRules((prev) => [rule, ...prev])}
              />
            )}

            {activeNav === "accounts" && (
              <div className="space-y-4">
                <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
                  <div>
                    <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                      Connected social accounts
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
                      Guided official OAuth flow — click Authorize, approve on each platform, then Next. No passwords collected.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConnectWizardOpen(true)}
                    className="brand-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-medium text-white"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    <span>Connect all platforms</span>
                  </button>
                </div>

                {oauthFeedback && (
                  <div className="flex items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-[12.5px] text-amber-900">
                    <span>{oauthFeedback}</span>
                    <button
                      type="button"
                      onClick={() => setOauthFeedback(null)}
                      className="text-amber-700 hover:text-amber-950"
                      aria-label="Dismiss notice"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}

                <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {[
                    {
                      platform: "Instagram" as const,
                      name: "Instagram Professional",
                      detail: `Graph API ${metaApiVersion} · Business or Creator accounts only`,
                      status: metaConfigured ? "Ready for OAuth" : "Permission required",
                      connectMode: "instagram_login" as const,
                    },
                    {
                      platform: "Facebook" as const,
                      name: "Facebook Pages",
                      detail: `Graph API ${metaApiVersion} · Personal profiles unsupported`,
                      status: metaConfigured ? "Ready for OAuth" : "Permission required",
                      connectMode: "facebook_login" as const,
                    },
                    {
                      platform: "X" as const,
                      name: "X (formerly Twitter)",
                      detail: "280 char standard · Automated API posting requires a paid X Developer tier (or use manual fallback)",
                      status: "API tier required",
                    },
                    {
                      platform: "LinkedIn" as const,
                      name: "LinkedIn",
                      detail: "Planned after Meta vertical slice and API product approval",
                      status: "Planned",
                    },
                    {
                      platform: "YouTube" as const,
                      name: "YouTube",
                      detail: "Planned via YouTube Data API (no general DM inbox)",
                      status: "Planned",
                    },
                  ].map((acc) => (
                    <div key={acc.name} className="glass-card rounded-2xl p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-black/[0.06] bg-white shadow-sm">
                            <PlatformIcon platform={acc.platform} className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                              {acc.name}
                            </div>
                            <div className="mt-1 text-[12.5px] text-[var(--text-secondary)]">{acc.detail}</div>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800">
                          {acc.status}
                        </span>
                      </div>
                      {acc.connectMode && (
                        <div className="mt-4 flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => void handleStartMetaOAuth(acc.connectMode)}
                            className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-[12px] font-medium text-[var(--accent-indigo)] transition-colors hover:bg-indigo-100"
                          >
                            Connect {acc.platform}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </section>

                {/* Honest Capability Matrix */}
                <section className="glass-card rounded-2xl p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                      Meta capability checklist ({metaApiVersion})
                    </h3>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      docs/META_SETUP_GUIDE.md
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      { label: "Publish image & carousel", state: "Permission required" },
                      { label: "Publish Reels", state: "Permission required" },
                      { label: "Publish Stories", state: "App Review / manual fallback" },
                      { label: "Read & reply comments", state: "Permission required" },
                      { label: "Instagram / Page DMs", state: "App Review required" },
                      { label: "Media Views insights", state: "Permission required" },
                    ].map((cap) => (
                      <div
                        key={cap.label}
                        className="flex items-center justify-between gap-2 rounded-xl border border-black/[0.06] bg-white/80 px-3 py-2 text-[12px]"
                      >
                        <span className="font-medium text-[var(--text-primary)]">{cap.label}</span>
                        <span className="shrink-0 text-[10.5px] font-medium text-amber-700">{cap.state}</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {activeNav === "media" && (
              <MediaLibraryView
                assets={mediaAssets}
                firebaseConfigured={firebaseConfigured}
                onAddAssets={(newAssets) => setMediaAssets((prev) => [...newAssets, ...prev])}
                onDeleteAssets={(ids) =>
                  setMediaAssets((prev) => prev.filter((asset) => !ids.includes(asset.id)))
                }
                onUseAssetInPost={(asset) => {
                  setComposerInitialMediaId(asset.id);
                  setComposerOpen(true);
                }}
              />
            )}

            {activeNav === "analytics" && (
              <AnalyticsView
                brandName={activeBrand.name}
                metaConfigured={metaConfigured}
                metaApiVersion={metaApiVersion}
              />
            )}

            {activeNav === "whatsapp" && <WhatsAppHubView />}

            {activeNav === "instagram" && <InstagramAutoDmView />}

            {activeNav === "catalog" && <CatalogView />}

            {activeNav === "orders" && <OrdersView />}

            {activeNav === "bookings" && <BookingsView />}

            {activeNav === "analytics" && <GrowthAnalyticsView />}

            {activeNav === "simulator" && <SimulatorView rules={automationRules} />}

            {activeNav === "credits" && <CreditsView />}

            {activeNav === "settings" && (
              <SettingsView
                orgName={activeBrand?.name ?? "My Business Workspace"}
                appUrl={appUrl}
                metaApiVersion={metaApiVersion}
                firebaseConfigured={firebaseConfigured}
                metaConfigured={metaConfigured}
                onConnectChannel={(ch) =>
                  setActiveNav(
                    ch === "WhatsApp"
                      ? "whatsapp"
                      : ch === "Instagram"
                        ? "instagram"
                        : "accounts"
                  )
                }
                onOpenSimulator={() => setActiveNav("simulator")}
              />
            )}

            {activeNav === "settings" && false && (
              <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="glass-card rounded-2xl p-5">
                  <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--text-primary)]">
                    <ShieldCheck className="h-4.5 w-4.5 text-[var(--accent-indigo)]" />
                    <span>Firebase connection status</span>
                  </div>
                  <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">
                    {firebaseConfigured
                      ? "All required Firebase client keys are present."
                      : "Add these environment variables in .env.local when you are ready to connect Firebase Auth, Firestore, and Storage:"}
                  </p>
                  {!firebaseConfigured && (
                    <ul className="mt-3 space-y-1.5 font-mono text-[12px] text-[var(--text-primary)]">
                      {missingFirebaseKeys.map((key) => (
                        <li
                          key={key}
                          className="rounded-lg border border-black/[0.06] bg-white/80 px-3 py-1.5"
                        >
                          {key}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-4 text-[12px] text-[var(--text-muted)]">
                    Security rules ready at <code className="font-mono">packages/db/firestore.rules</code> and{" "}
                    <code className="font-mono">packages/db/storage.rules</code>.
                  </p>
                </div>

                <div className="glass-card rounded-2xl p-5">
                  <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--text-primary)]">
                    <Clock className="h-4.5 w-4.5 text-[var(--accent-indigo)]" />
                    <span>Deployment & Meta readiness</span>
                  </div>
                  <dl className="mt-3 space-y-2.5 text-[13px]">
                    <div className="flex justify-between gap-4 border-b border-black/[0.05] pb-2">
                      <dt className="text-[var(--text-muted)]">Configured app URL</dt>
                      <dd className="font-mono text-[12px] text-[var(--text-primary)]">{appUrl}</dd>
                    </div>
                    <div className="flex justify-between gap-4 border-b border-black/[0.05] pb-2">
                      <dt className="text-[var(--text-muted)]">Future production domain</dt>
                      <dd className="font-mono text-[12px] text-[var(--text-primary)]">
                        social.aispace.co.in
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[var(--text-muted)]">Meta Graph API pinned</dt>
                      <dd className="font-mono text-[12px] text-[var(--text-primary)]">{metaApiVersion}</dd>
                    </div>
                  </dl>
                </div>
              </section>
            )}
          </main>
        </div>
      </div>

      {/* Selected Post Detail Drawer */}
      {selectedPost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="selected-post-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[2px]"
        >
          <div className="glass-card w-full max-w-md rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[12px] font-medium text-[var(--text-muted)]">
                  {selectedPost.platform} · {selectedPost.dayLabel} at {selectedPost.timeLabel}
                </div>
                <h3 id="selected-post-title" className="mt-0.5 text-[16px] font-semibold text-[var(--text-primary)]">
                  {selectedPost.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                aria-label="Close post details"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
              {selectedPost.caption}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-3">
              <span
                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE[selectedPost.status].cls}`}
              >
                {STATUS_BADGE[selectedPost.status].label}
              </span>
              <div className="flex items-center gap-2">
                {selectedPost.status === "manual_publish_required" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleCopyManualCaption(selectedPost)}
                      className="rounded-lg border border-black/[0.1] bg-white px-3 py-1.5 text-[12px] font-medium text-slate-800 hover:bg-slate-50"
                    >
                      {copiedCaptionId === selectedPost.id ? "Copied" : "Copy caption"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkManuallyPublished(selectedPost.id)}
                      className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[12px] font-medium text-amber-800 hover:bg-amber-100"
                    >
                      Confirm manual post
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedPost(null)}
                  className="rounded-lg bg-[var(--text-primary)] px-3.5 py-1.5 text-[12px] font-medium text-white"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Client Brand Modal (Blueprint Prompt 3) */}
      {createBrandOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-brand-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[3px]"
        >
          <div className="glass-card w-full max-w-md rounded-2xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 id="create-brand-title" className="text-[16px] font-semibold text-[var(--text-primary)]">
                Add client brand
              </h3>
              <button
                type="button"
                onClick={() => setCreateBrandOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-black/5"
                aria-label="Close create brand modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label htmlFor="new-brand-name" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                  Brand name
                </label>
                <input
                  id="new-brand-name"
                  name="newBrandName"
                  value={newBrandName}
                  onChange={(e) => setNewBrandName(e.target.value)}
                  placeholder="e.g., Greenleaf Organics"
                  className="h-10 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-brand-industry" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Industry
                  </label>
                  <select
                    id="new-brand-industry"
                    name="newBrandIndustry"
                    value={newBrandIndustry}
                    onChange={(e) => setNewBrandIndustry(e.target.value)}
                    className="h-10 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] text-slate-900 outline-none"
                  >
                    <option value="Healthcare">Healthcare</option>
                    <option value="Restaurant">Restaurant</option>
                    <option value="Fitness">Fitness / Gym</option>
                    <option value="Education">Education</option>
                    <option value="Retail">Retail</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="new-brand-color" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Brand color
                  </label>
                  <input
                    id="new-brand-color"
                    name="newBrandColor"
                    type="color"
                    value={newBrandColor}
                    onChange={(e) => setNewBrandColor(e.target.value)}
                    className="h-10 w-full cursor-pointer rounded-xl border border-black/[0.08] bg-white p-1"
                  />
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateBrandOpen(false)}
                className="rounded-xl border border-black/[0.08] bg-white px-4 py-2 text-[13px] font-medium text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateBrand}
                className="brand-gradient-btn rounded-xl px-4 py-2 text-[13px] font-medium text-white"
              >
                Create brand
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Firebase Auth Modal (social-8fb3d) */}
      <FirebaseAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />

      {/* Guided Connect All Social Accounts Wizard */}
      <ConnectWizardModal
        open={connectWizardOpen}
        onClose={() => setConnectWizardOpen(false)}
      />

      {/* Full Multi-Platform Post Composer */}
      <PostComposer
        key={composerInitialMediaId ?? (composerOpen ? "open" : "closed")}
        open={composerOpen}
        brandName={activeBrand.name}
        brandInitials={activeBrand.initials}
        brandColor={activeBrand.color}
        mediaAssets={mediaAssets}
        initialMediaId={composerInitialMediaId}
        onClose={() => {
          setComposerOpen(false);
          setComposerInitialMediaId(null);
        }}
        onSubmit={handleComposedPostSubmit}
      />
    </div>
  );
}

function StatCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="glass-card rounded-2xl p-4">
      <div className="text-[12px] font-medium text-[var(--text-secondary)]">{label}</div>
      <div className="mt-1.5 text-[28px] font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
        {value}
      </div>
      <div className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">{note}</div>
    </div>
  );
}
