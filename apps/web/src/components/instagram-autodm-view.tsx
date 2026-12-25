"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  Copy,
  Download,
  ExternalLink,
  FlaskConical,
  MessageSquareHeart,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";

type IgTab = "campaigns" | "activity" | "tester";

interface IgDelivery {
  id: string;
  campaignName: string;
  actorId: string;
  commentText: string;
  matchedKeyword: string;
  publicReplyStatus: string;
  dmStatus: string;
  createdAt: string;
}
import { PlatformIcon } from "@/components/platform-icon";
import { getFirebaseAuth } from "@/lib/firebase-client";

interface IgCampaign {
  id: string;
  name: string;
  active: boolean;
  targetScope: "all_posts" | "specific_post";
  postIdOrUrl: string;
  matchMode: "contains" | "exact" | "any_comment";
  keywords: string[];
  publicReplyVariants: string[];
  requireFollowGate: boolean;
  followGatePrompt: string;
  dmText: string;
  buttonTitle: string;
  buttonUrl: string;
  autoCreateLead: boolean;
  safetyMode: "controlled_auto" | "approval_required";
  sentCount: number;
}

const STARTER_CAMPAIGN: IgCampaign = {
  id: "starter-ig-reel",
  name: "Reel Comment PRICE → Auto-DM",
  active: true,
  targetScope: "all_posts",
  postIdOrUrl: "",
  matchMode: "contains",
  keywords: ["price", "details", "link"],
  publicReplyVariants: [
    "Sent the details to your DM!",
    "Check your inbox — we just messaged you.",
    "Shared the link and pricing in your DM.",
  ],
  requireFollowGate: false,
  followGatePrompt: "Follow our page first, then tap below to unlock the link.",
  dmText: "Hi! Here are our latest packages and booking link.",
  buttonTitle: "View Details",
  buttonUrl: "https://social.aispace.co.in",
  autoCreateLead: true,
  safetyMode: "approval_required",
  sentCount: 0,
};

export function InstagramAutoDmView() {
  const [campaigns, setCampaigns] = useState<IgCampaign[]>([STARTER_CAMPAIGN]);
  const [igConnected, setIgConnected] = useState(false);
  const [igHandle, setIgHandle] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("http://localhost:3000/api/meta/webhook");
  const [notice, setNotice] = useState<string | null>(null);
  const [igTab, setIgTab] = useState<IgTab>("campaigns");
  const [deliveries, setDeliveries] = useState<IgDelivery[]>([]);
  const [sampleComment, setSampleComment] = useState("PRICE please! Send link");
  const [sampleFollows, setSampleFollows] = useState(true);

  // Builder modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [targetScope, setTargetScope] = useState<"all_posts" | "specific_post">("all_posts");
  const [postIdOrUrl, setPostIdOrUrl] = useState("");
  const [matchMode, setMatchMode] = useState<"contains" | "exact" | "any_comment">("contains");
  const [keywordsInput, setKeywordsInput] = useState("price, link, info");
  const [variantsInput, setVariantsInput] = useState(
    "Sent to your DM!\nCheck your message requests — sent details."
  );
  const [requireFollowGate, setRequireFollowGate] = useState(false);
  const [dmText, setDmText] = useState("Hi! Thanks for commenting. Here is the info you asked for:");
  const [buttonTitle, setButtonTitle] = useState("Book or Order");
  const [buttonUrl, setButtonUrl] = useState("");
  const [safetyMode, setSafetyMode] = useState<"controlled_auto" | "approval_required">(
    "approval_required"
  );
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const user = getFirebaseAuth()?.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch("/api/instagram/campaigns", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        webhookUrl?: string;
        instagramConnected?: boolean;
        instagramHandle?: string;
        campaigns?: IgCampaign[];
      };
      if (data.webhookUrl) setWebhookUrl(data.webhookUrl);
      setIgConnected(Boolean(data.instagramConnected));
      setIgHandle(data.instagramHandle ?? "");
      if (data.campaigns && data.campaigns.length > 0) {
        setCampaigns(data.campaigns);
      }
      const actRes = await fetch("/api/instagram/activity", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (actRes.ok) {
        const actData = (await actRes.json()) as { deliveries?: IgDelivery[] };
        if (actData.deliveries) setDeliveries(actData.deliveries);
      }
    } catch {
      // Keep starter preview available
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateCampaign(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);

    const payload = {
      name: name.trim(),
      targetScope,
      postIdOrUrl: postIdOrUrl.trim(),
      matchMode,
      keywords: keywordsInput
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
      publicReplyVariants: variantsInput
        .split("\n")
        .map((v) => v.trim())
        .filter(Boolean),
      requireFollowGate,
      dmText: dmText.trim(),
      buttonTitle: buttonTitle.trim(),
      buttonUrl: buttonUrl.trim(),
      safetyMode,
      autoCreateLead: true,
    };

    try {
      const user = getFirebaseAuth()?.currentUser;
      if (user) {
        const token = await user.getIdToken();
        const res = await fetch("/api/instagram/campaigns", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as { campaign?: IgCampaign; error?: string };
        if (!res.ok) {
          setNotice(data.error || "Could not create campaign.");
          return;
        }
        if (data.campaign) {
          setCampaigns((prev) => [data.campaign!, ...prev]);
          setNotice(`Saved "${data.campaign.name}" to Firestore.`);
        }
      } else {
        setCampaigns((prev) => [
          {
            ...payload,
            id: `local-${Date.now()}`,
            active: true,
            followGatePrompt: "Follow our page first to unlock your link.",
            sentCount: 0,
          },
          ...prev,
        ]);
        setNotice("Added campaign locally (sign in to save to Firestore).");
      }

      setName("");
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setCampaigns((prev) => prev.filter((c) => c.id !== id));
    const user = getFirebaseAuth()?.currentUser;
    if (user && !id.startsWith("starter-") && !id.startsWith("local-")) {
      const token = await user.getIdToken();
      await fetch(`/api/instagram/campaigns?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  }

  function handleExportActivityCsv() {
    const header = "Time,Campaign,User,Comment,Keyword,PublicReply,DMStatus";
    const rows = deliveries.map((d) =>
      [
        d.createdAt,
        d.campaignName,
        d.actorId,
        d.commentText,
        d.matchedKeyword,
        d.publicReplyStatus,
        d.dmStatus,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "instagram-autodm-activity.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const matchedPreview = campaigns.find((c) => {
    if (!c.active) return false;
    if (c.matchMode === "any_comment") return true;
    const lower = sampleComment.trim().toLowerCase();
    if (c.matchMode === "exact") {
      return c.keywords.some((k) => lower === k.toLowerCase());
    }
    return c.keywords.some((k) => lower.includes(k.toLowerCase()));
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50">
              <PlatformIcon platform="Instagram" className="h-4.5 w-4.5" />
            </div>
            <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
              Instagram Auto-DM
            </h2>
          </div>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Reply to Reel & post comments publicly and send instant DMs with optional follow-gate checks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/meta/oauth/start?provider=Instagram"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-black/[0.1] bg-white px-3.5 text-[12.5px] font-medium text-slate-800 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5 text-slate-600" />
            <span>{igConnected ? `Connected (${igHandle || "IG"})` : "Connect Instagram"}</span>
          </a>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            <span>New Auto-DM</span>
          </button>
        </div>
      </div>

      {/* Webhook & Flow Readiness Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.08] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${
              igConnected ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                igConnected ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            {igConnected ? "Instagram OAuth connected" : "Connect Instagram Professional account"}
          </span>
          <span className="text-[var(--text-muted)]">
            Webhook: <code className="font-mono text-[11.5px] text-slate-700">{webhookUrl}</code>
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(webhookUrl);
            setNotice("Copied Instagram webhook URL.");
          }}
          className="inline-flex items-center gap-1 rounded-md border border-black/[0.08] bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-700 hover:bg-slate-50"
        >
          <Copy className="h-3 w-3" />
          <span>Copy URL</span>
        </button>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/85 px-4 py-2.5 text-[12.5px] font-medium text-blue-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Underline Tabs: Campaigns | Delivery Activity | Test Comment */}
      <div className="flex flex-wrap items-center gap-6 border-b border-black/[0.08]">
        {[
          { id: "campaigns" as const, label: "Campaigns", icon: MessageSquareHeart },
          { id: "activity" as const, label: "Delivery Activity", icon: Activity },
          { id: "tester" as const, label: "Test Comment", icon: FlaskConical },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = igTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setIgTab(tab.id)}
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

      {/* Campaigns Grid */}
      {igTab === "campaigns" && (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {campaigns.map((camp) => (
          <div
            key={camp.id}
            className="flex flex-col justify-between rounded-xl border border-l-[3px] border-black/[0.08] border-l-[#2563eb] bg-white p-5"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                    {camp.name}
                  </h3>
                  <p className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">
                    {camp.targetScope === "all_posts"
                      ? "Applies to all posts & Reels"
                      : `Specific post: ${camp.postIdOrUrl || "Custom ID"}`}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    camp.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {camp.active ? "Active" : "Paused"}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {camp.matchMode === "any_comment" ? (
                  <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                    Any comment
                  </span>
                ) : (
                  camp.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md border border-black/[0.08] bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                    >
                      {kw}
                    </span>
                  ))
                )}
                {camp.requireFollowGate && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                    <UserCheck className="h-3 w-3" />
                    Follow gate on
                  </span>
                )}
              </div>

              <div className="rounded-lg border border-black/[0.06] bg-slate-50/70 p-3 text-[12.5px] text-[var(--text-secondary)]">
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                  <MessageSquareHeart className="h-3.5 w-3.5 text-[#2563eb]" />
                  <span>Auto-DM message</span>
                </div>
                <p>{camp.dmText}</p>
                {camp.buttonTitle && (
                  <span className="mt-2 inline-block rounded-md border border-black/[0.1] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#2563eb]">
                    {camp.buttonTitle}
                  </span>
                )}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-black/[0.06] pt-3 text-[12px]">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#2563eb]" />
                {camp.safetyMode === "controlled_auto" ? "Acts on its own" : "Checks with you"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCampaigns((prev) =>
                      prev.map((c) => (c.id === camp.id ? { ...c, active: !c.active } : c))
                    )
                  }
                  className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)] hover:text-[#2563eb]"
                >
                  {camp.active ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  <span>{camp.active ? "Pause" : "Resume"}</span>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${camp.name}`}
                  onClick={() => void handleDelete(camp.id)}
                  className="rounded-md p-1 text-[var(--text-muted)] hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      )}

      {/* Delivery Activity Log + CSV Export (adapted from auto-dm-main) */}
      {igTab === "activity" && (
        <div className="rounded-xl border border-black/[0.08] bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                Comment-to-DM Activity ({deliveries.length})
              </h3>
              <p className="text-[12px] text-[var(--text-muted)]">
                Tracks every matched Instagram comment, public reply variant, and DM status.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportActivityCsv}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/[0.1] bg-white px-3 text-[12px] font-medium text-slate-800 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          {deliveries.length === 0 ? (
            <p className="py-6 text-center text-[12.5px] text-[var(--text-muted)]">
              No Instagram Comment-to-DM deliveries recorded yet. Connect Instagram and receive a comment to see live logs.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[12.5px]">
                <thead className="border-b border-black/[0.06] text-[11.5px] font-medium text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2.5 pr-3">Campaign</th>
                    <th className="py-2.5 pr-3">Comment</th>
                    <th className="py-2.5 pr-3">Public Reply</th>
                    <th className="py-2.5">DM Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {deliveries.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">
                        {d.campaignName}
                      </td>
                      <td className="py-2.5 pr-3 text-[var(--text-secondary)]">{d.commentText}</td>
                      <td className="py-2.5 pr-3 font-mono text-[11.5px]">{d.publicReplyStatus}</td>
                      <td className="py-2.5 font-mono text-[11.5px]">{d.dmStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Test Comment Dry-Run (adapted from auto-dm-main) */}
      {igTab === "tester" && (
        <div className="max-w-2xl space-y-4 rounded-xl border border-black/[0.08] bg-white p-5">
          <div>
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Test Comment-to-DM Trigger
            </h3>
            <p className="text-[12px] text-[var(--text-muted)]">
              Preview which campaign matches, what public reply variant runs, and how Follow Gate behaves.
            </p>
          </div>
          <input
            id="ig-test-comment"
            value={sampleComment}
            onChange={(e) => setSampleComment(e.target.value)}
            placeholder="Type a sample Reel comment..."
            className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
          />
          <label className="flex items-center gap-2 text-[12.5px] text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={sampleFollows}
              onChange={(e) => setSampleFollows(e.target.checked)}
              className="accent-[#2563eb]"
            />
            <span>Commenter follows your Instagram account</span>
          </label>

          {matchedPreview ? (
            <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/75 p-4 text-[12.5px] text-emerald-950">
              <div className="font-semibold">Matched campaign: {matchedPreview.name}</div>
              <div>
                <strong>Public reply:</strong>{" "}
                {matchedPreview.publicReplyVariants[0] ?? "Sent details to your DM!"}
              </div>
              <div>
                <strong>DM sent:</strong>{" "}
                {matchedPreview.requireFollowGate && !sampleFollows
                  ? `[Follow Gate] ${matchedPreview.followGatePrompt}`
                  : matchedPreview.dmText}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-black/[0.08] bg-slate-50 p-4 text-[12.5px] text-[var(--text-muted)]">
              No active Auto-DM campaign matched that comment.
            </div>
          )}
        </div>
      )}

      {/* Create Auto-DM Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ig-campaign-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleCreateCampaign}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-black/[0.08] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 id="ig-campaign-title" className="text-[16px] font-semibold text-[var(--text-primary)]">
                New Instagram Auto-DM Campaign
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-[var(--text-muted)] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="ig-name" className="mb-1 block text-[12px] font-medium">
                  Campaign name
                </label>
                <input
                  id="ig-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Summer Offer Reel → DM"
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ig-scope" className="mb-1 block text-[12px] font-medium">
                    Target posts
                  </label>
                  <select
                    id="ig-scope"
                    value={targetScope}
                    onChange={(e) =>
                      setTargetScope(e.target.value as "all_posts" | "specific_post")
                    }
                    className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12.5px] outline-none focus:border-[#2563eb]"
                  >
                    <option value="all_posts">All posts & Reels</option>
                    <option value="specific_post">Specific post / Reel</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ig-match" className="mb-1 block text-[12px] font-medium">
                    Trigger mode
                  </label>
                  <select
                    id="ig-match"
                    value={matchMode}
                    onChange={(e) =>
                      setMatchMode(e.target.value as "contains" | "exact" | "any_comment")
                    }
                    className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12.5px] outline-none focus:border-[#2563eb]"
                  >
                    <option value="contains">Contains keyword</option>
                    <option value="exact">Exact match</option>
                    <option value="any_comment">Any comment</option>
                  </select>
                </div>
              </div>

              {targetScope === "specific_post" && (
                <div>
                  <label htmlFor="ig-post-id" className="mb-1 block text-[12px] font-medium">
                    Post or Reel URL / Media ID
                  </label>
                  <input
                    id="ig-post-id"
                    value={postIdOrUrl}
                    onChange={(e) => setPostIdOrUrl(e.target.value)}
                    placeholder="https://www.instagram.com/reel/..."
                    className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[12.5px] outline-none focus:border-[#2563eb]"
                  />
                </div>
              )}

              {matchMode !== "any_comment" && (
                <div>
                  <label htmlFor="ig-keywords" className="mb-1 block text-[12px] font-medium">
                    Keywords (comma separated)
                  </label>
                  <input
                    id="ig-keywords"
                    value={keywordsInput}
                    onChange={(e) => setKeywordsInput(e.target.value)}
                    className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="ig-variants" className="mb-1 block text-[12px] font-medium">
                  Public comment reply variants (one per line, rotated automatically)
                </label>
                <textarea
                  id="ig-variants"
                  rows={2}
                  value={variantsInput}
                  onChange={(e) => setVariantsInput(e.target.value)}
                  className="w-full rounded-lg border border-black/[0.1] p-2.5 text-[12.5px] outline-none focus:border-[#2563eb]"
                />
              </div>

              <div>
                <label htmlFor="ig-dm" className="mb-1 block text-[12px] font-medium">
                  Private DM message
                </label>
                <textarea
                  id="ig-dm"
                  required
                  rows={2}
                  value={dmText}
                  onChange={(e) => setDmText(e.target.value)}
                  className="w-full rounded-lg border border-black/[0.1] p-2.5 text-[12.5px] outline-none focus:border-[#2563eb]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ig-btn-title" className="mb-1 block text-[12px] font-medium">
                    DM Button Label
                  </label>
                  <input
                    id="ig-btn-title"
                    value={buttonTitle}
                    onChange={(e) => setButtonTitle(e.target.value)}
                    className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[12.5px] outline-none focus:border-[#2563eb]"
                  />
                </div>
                <div>
                  <label htmlFor="ig-btn-url" className="mb-1 block text-[12px] font-medium">
                    Button Link URL
                  </label>
                  <input
                    id="ig-btn-url"
                    value={buttonUrl}
                    onChange={(e) => setButtonUrl(e.target.value)}
                    placeholder="https://..."
                    className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[12.5px] outline-none focus:border-[#2563eb]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={requireFollowGate}
                  onChange={(e) => setRequireFollowGate(e.target.checked)}
                  className="accent-[#2563eb]"
                />
                <span>Require user to follow before sending link (Follow Gate)</span>
              </label>

              <div>
                <label htmlFor="ig-safety" className="mb-1 block text-[12px] font-medium">
                  Safety mode
                </label>
                <select
                  id="ig-safety"
                  value={safetyMode}
                  onChange={(e) =>
                    setSafetyMode(e.target.value as "controlled_auto" | "approval_required")
                  }
                  className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12.5px] outline-none focus:border-[#2563eb]"
                >
                  <option value="approval_required">Checks with you (draft first)</option>
                  <option value="controlled_auto">Acts on its own</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-black/[0.06] pt-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-black/[0.1] px-3.5 py-1.5 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#2563eb] px-4 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8]"
              >
                {saving ? "Saving…" : "Save Auto-DM"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
