"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bot,
  CheckCheck,
  Download,
  ExternalLink,
  FileText,
  Mic,
  MoreVertical,
  RefreshCw,
  Search,
  Send,
  Tag,
  User as UserIcon,
} from "lucide-react";
import { PlatformIcon } from "@/components/platform-icon";
import { getFirebaseAuth } from "@/lib/firebase-client";

interface ChatBubble {
  id: string;
  direction: "inbound" | "outbound";
  text: string;
  time: string;
  attachmentName?: string;
  attachmentSize?: string;
}

interface InboxConversation {
  id: string;
  recipient?: string;
  isLive?: boolean;
  accountId: string;
  sender: string;
  initials: string;
  avatarBg: string;
  channel: "WhatsApp" | "Instagram" | "Facebook";
  assignedTo: "mine" | "unassigned";
  tags: string[];
  snippet: string;
  timeLabel: string;
  unread: number;
  messages: ChatBubble[];
}

const ACCOUNTS = [
  { id: "acc-wa", name: "Aurora Clinic WA", label: "WhatsApp Business", channel: "WhatsApp" as const, unread: 3 },
  { id: "acc-ig", name: "aurora.dental", label: "Instagram", channel: "Instagram" as const, unread: 2 },
  { id: "acc-fb", name: "Aurora Dental Page", label: "Facebook Page", channel: "Facebook" as const, unread: 1 },
];

const INITIAL_CONVERSATIONS: InboxConversation[] = [
  {
    id: "conv-1",
    accountId: "acc-ig",
    sender: "ananya_reddy",
    initials: "AR",
    avatarBg: "#e1268c",
    channel: "Instagram",
    assignedTo: "mine",
    tags: ["Aligners", "High Intent"],
    snippet: "Hi! I'm interested in clear aligners. Do you have Saturday slots?",
    timeLabel: "10:30 AM",
    unread: 2,
    messages: [
      {
        id: "m1",
        direction: "inbound",
        text: "Hi! I'm interested in clear aligners. Do you have Saturday slots?",
        time: "10:30 AM",
      },
      {
        id: "m2",
        direction: "outbound",
        text: "Hi Ananya! Yes, we have morning consultation slots open on Saturday between 9:30 AM and 1:00 PM IST.",
        time: "10:31 AM",
      },
      {
        id: "m3",
        direction: "inbound",
        text: "That sounds good. Can you share the consultation details and clinic brochure?",
        time: "10:32 AM",
      },
      {
        id: "m4",
        direction: "outbound",
        text: "Sure! Here are the approved clinic timings and checklist before your visit.",
        time: "10:33 AM",
        attachmentName: "Aligner_Consultation_Guide.pdf",
        attachmentSize: "240 KB",
      },
    ],
  },
  {
    id: "conv-2",
    accountId: "acc-wa",
    sender: "rahul_verma",
    initials: "RV",
    avatarBg: "#10b981",
    channel: "WhatsApp",
    assignedTo: "mine",
    tags: ["Checkup"],
    snippet: "Do you have routine checkup slots open tomorrow evening?",
    timeLabel: "09:48 AM",
    unread: 1,
    messages: [
      {
        id: "w1",
        direction: "inbound",
        text: "Do you have routine checkup slots open tomorrow evening?",
        time: "09:48 AM",
      },
    ],
  },
  {
    id: "conv-3",
    accountId: "acc-wa",
    sender: "neha_patel",
    initials: "NP",
    avatarBg: "#6b46f2",
    channel: "WhatsApp",
    assignedTo: "unassigned",
    tags: ["Location"],
    snippet: "Please share your Jubilee Hills clinic location pin and timings.",
    timeLabel: "Yesterday",
    unread: 2,
    messages: [
      {
        id: "w2",
        direction: "inbound",
        text: "Please share your Jubilee Hills clinic location pin and timings.",
        time: "Yesterday",
      },
    ],
  },
  {
    id: "conv-4",
    accountId: "acc-fb",
    sender: "arjun_mehta",
    initials: "AM",
    avatarBg: "#2563eb",
    channel: "Facebook",
    assignedTo: "unassigned",
    tags: ["Pediatric"],
    snippet: "Is pediatric dental consultation available on weekends?",
    timeLabel: "Yesterday",
    unread: 1,
    messages: [
      {
        id: "f1",
        direction: "inbound",
        text: "Is pediatric dental consultation available on weekends?",
        time: "Yesterday",
      },
    ],
  },
];

function ChannelMiniIcon({ channel, className = "h-3.5 w-3.5" }: { channel: InboxConversation["channel"]; className?: string }) {
  if (channel === "WhatsApp") {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full bg-emerald-500 text-[8px] font-bold text-white ${className}`}
        aria-hidden="true"
      >
        W
      </span>
    );
  }
  return <PlatformIcon platform={channel} className={className} />;
}

export function UnifiedInboxView() {
  const [conversations, setConversations] = useState<InboxConversation[]>(INITIAL_CONVERSATIONS);
  const [channelFilter, setChannelFilter] = useState<"All" | "WhatsApp" | "Instagram" | "Facebook">("All");
  const [assignFilter, setAssignFilter] = useState<"all" | "mine" | "unassigned">("all");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [tagFilter, setTagFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string>(INITIAL_CONVERSATIONS[0]!.id);
  const [search, setSearch] = useState("");
  const [replyMode, setReplyMode] = useState<"ai" | "human">("ai");
  const [composerText, setComposerText] = useState("");
  const [recording, setRecording] = useState(false);
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [sendNote, setSendNote] = useState<string | null>(null);
  const [liveCount, setLiveCount] = useState(0);

  const loadConversations = useCallback(async () => {
    try {
      const user = getFirebaseAuth()?.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch("/api/inbox/conversations", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { conversations?: InboxConversation[] };
      if (Array.isArray(data.conversations) && data.conversations.length > 0) {
        setConversations(data.conversations);
        setSelectedId(data.conversations[0]!.id);
        setLiveCount(data.conversations.length);
      }
    } catch {
      // Keep preview fallback if offline
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const visibleConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (channelFilter !== "All" && c.channel !== channelFilter) return false;
      if (assignFilter !== "all" && c.assignedTo !== assignFilter) return false;
      if (unreadOnly && c.unread === 0) return false;
      if (tagFilter && !c.tags.includes(tagFilter)) return false;
      if (!q) return true;
      return (
        c.sender.toLowerCase().includes(q) ||
        c.snippet.toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [conversations, channelFilter, assignFilter, unreadOnly, tagFilter, search]);

  const activeConv =
    visibleConversations.find((c) => c.id === selectedId) ??
    conversations.find((c) => c.id === selectedId) ??
    conversations[0]!;

  function handleExportChatReport() {
    const header = "Conversation,Channel,Direction,Time,Message";
    const rows = activeConv.messages.map((m) =>
      [activeConv.sender, activeConv.channel, m.direction, m.time, m.text]
        .map((v) => `"${v.replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chat-report-${activeConv.sender}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSend() {
    const clean = composerText.trim();
    if (!clean) return;
    const nowLabel = new Date().toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    });
    const nextMsg: ChatBubble = {
      id: `local-${Date.now()}`,
      direction: "outbound",
      text: clean,
      time: nowLabel,
    };
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConv.id
          ? {
              ...c,
              snippet: clean,
              timeLabel: nowLabel,
              unread: 0,
              messages: [...c.messages, nextMsg],
            }
          : c
      )
    );
    setComposerText("");

    const user = getFirebaseAuth()?.currentUser;
    if (user && activeConv.isLive) {
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/inbox/reply", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            threadId: activeConv.id,
            channel: activeConv.channel === "Instagram" ? "instagram" : "whatsapp",
            recipient: activeConv.recipient || activeConv.sender,
            text: clean,
          }),
        });
        const data = (await res.json()) as { delivery?: { status?: string } };
        setSendNote(
          data.delivery?.status === "sent"
            ? "Sent live via Meta Cloud API."
            : "Saved to Firestore inbox (connect WhatsApp/Meta token to deliver live)."
        );
        return;
      } catch {
        // Fall through to local note
      }
    }
    setSendNote(
      liveCount > 0
        ? "Saved in thread."
        : "Added in local preview. Live sending activates once Meta/WhatsApp API tokens are configured."
    );
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] min-h-[600px] w-full flex-col">
      {/* Clean Header Bar (edge-to-edge full-screen) */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-black/[0.07] bg-white px-5 py-3">
        <div>
          <h2 className="text-[18px] font-semibold tracking-tight text-[var(--text-primary)]">
            Inbox
          </h2>
          <p className="text-[12.5px] text-[var(--text-muted)]">
            Manage your WhatsApp, Instagram, and Facebook conversations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-black/[0.08] bg-white/80 p-1">
            <button
              type="button"
              onClick={() => setReplyMode("ai")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                replyMode === "ai"
                  ? "brand-gradient-btn text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              <span>AI Assistant</span>
            </button>
            <button
              type="button"
              onClick={() => setReplyMode("human")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                replyMode === "human"
                  ? "bg-[var(--text-primary)] text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <UserIcon className="h-3.5 w-3.5" />
              <span>Human</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportChatReport}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3.5 text-[12px] font-medium text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Chat</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setSendNote(`Profile preview for ${activeConv.sender} (${activeConv.channel}).`)
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3.5 text-[12px] font-medium text-slate-800 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open profile</span>
          </button>
        </div>
      </div>

      {/* 3-Column Unified Inbox Body — fills full height to bottom edge */}
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden bg-white lg:grid-cols-[248px_310px_1fr]">
        {/* Column 1: Accounts Rail */}
        <div className="border-b border-black/[0.06] p-4 lg:border-b-0 lg:border-r">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">Accounts</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Preview
              </span>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(["All", "WhatsApp", "Instagram", "Facebook"] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannelFilter(ch)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  channelFilter === ch
                    ? "border-[var(--accent-indigo)] bg-indigo-50 text-[var(--accent-indigo)]"
                    : "border-black/[0.07] bg-white/80 text-[var(--text-secondary)] hover:bg-white"
                }`}
              >
                {ch !== "All" && <ChannelMiniIcon channel={ch} className="h-3 w-3" />}
                <span>{ch}</span>
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            {ACCOUNTS.map((acc) => {
              const active = channelFilter === acc.channel;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setChannelFilter(active ? "All" : acc.channel)}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-xl p-2.5 text-left transition-colors ${
                    active ? "bg-indigo-50/85 ring-1 ring-indigo-200/70" : "hover:bg-black/[0.03]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-black/[0.06] bg-white shadow-sm">
                      <ChannelMiniIcon channel={acc.channel} className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                        {acc.name}
                      </div>
                      <div className="truncate text-[11px] text-[var(--text-muted)]">{acc.label}</div>
                    </div>
                  </div>
                  <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-indigo-100/90 px-1.5 font-mono text-[10.5px] font-semibold text-[var(--accent-indigo)] tabular-nums">
                    {acc.unread}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Column 2: Conversations List */}
        <div className="flex flex-col border-b border-black/[0.06] p-4 lg:border-b-0 lg:border-r">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                {channelFilter === "All" ? "All conversations" : `${channelFilter}`}
              </div>
              <div className="text-[11.5px] text-[var(--text-muted)]">
                {visibleConversations.length} conversation{visibleConversations.length === 1 ? "" : "s"}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                void loadConversations();
              }}
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-black/[0.04]"
              aria-label="Refresh conversations"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="relative mb-2.5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              id="inbox-search"
              name="inboxSearch"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats or lead tags…"
              className="h-9 w-full rounded-xl border border-black/[0.08] bg-white/85 pl-8 pr-3 text-[12.5px] outline-none focus:border-[var(--accent-indigo)]/50"
            />
          </div>

          {/* All / Mine / Unassigned + Unread Only + Tag Filter */}
          <div className="mb-3 space-y-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100/80 p-0.5 text-[11px] font-medium">
              {(
                [
                  ["all", "All"],
                  ["mine", "Mine"],
                  ["unassigned", "Unassigned"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAssignFilter(key)}
                  className={`flex-1 rounded-md py-1 transition ${
                    assignFilter === key
                      ? "bg-white text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={unreadOnly}
                  onChange={(e) => setUnreadOnly(e.target.checked)}
                  className="rounded border-black/20"
                />
                <span>Unread only</span>
              </label>
              <select
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                aria-label="Filter lead tags"
                className="h-7 rounded-md border border-black/[0.08] bg-white px-2 text-[11px] text-[var(--text-secondary)]"
              >
                <option value="">All lead tags</option>
                <option value="Aligners">Aligners</option>
                <option value="High Intent">High Intent</option>
                <option value="Checkup">Checkup</option>
                <option value="Location">Location</option>
                <option value="Pediatric">Pediatric</option>
              </select>
            </div>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto">
            {visibleConversations.map((conv) => {
              const selected = conv.id === activeConv.id;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(conv.id);
                    setSendNote(null);
                  }}
                  className={`flex w-full items-start gap-3 rounded-xl p-3 text-left transition-colors ${
                    selected
                      ? "bg-indigo-50/80 ring-1 ring-indigo-200/70"
                      : "hover:bg-black/[0.03]"
                  }`}
                >
                  <div className="relative shrink-0">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-full text-[12px] font-semibold text-white"
                      style={{ backgroundColor: conv.avatarBg }}
                    >
                      {conv.initials}
                    </div>
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-white p-0.5 shadow-sm">
                      <ChannelMiniIcon channel={conv.channel} className="h-3.5 w-3.5" />
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                        {conv.sender}
                      </span>
                      <span className="shrink-0 font-mono text-[10.5px] text-[var(--text-muted)] tabular-nums">
                        {conv.timeLabel}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p className="line-clamp-2 text-[11.5px] leading-snug text-[var(--text-secondary)]">
                        {conv.snippet}
                      </p>
                      {conv.unread > 0 && (
                        <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[var(--accent-magenta)] px-1.5 font-mono text-[10.5px] font-semibold text-white tabular-nums">
                          {conv.unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Column 3: Active Chat Thread */}
        <div className="flex flex-col bg-white/35">
          {/* Thread Header */}
          <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-3.5">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[12px] font-semibold text-white"
                  style={{ backgroundColor: activeConv.avatarBg }}
                >
                  {activeConv.initials}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-white p-0.5 shadow-sm">
                  <ChannelMiniIcon channel={activeConv.channel} className="h-3.5 w-3.5" />
                </span>
              </div>
              <div>
                <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {activeConv.sender}
                </div>
                <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)]">
                  <span>{activeConv.channel}</span>
                  <span>·</span>
                  <span className="font-medium text-[var(--accent-indigo)]">
                    {replyMode === "ai" ? "AI Assistant active" : "Human takeover"}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-black/[0.04]"
              aria-label="Conversation options"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {activeConv.messages.map((msg) => {
              const isOutbound = msg.direction === "outbound";
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isOutbound ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed shadow-sm sm:max-w-[70%] ${
                      isOutbound
                        ? "rounded-br-md bg-[linear-gradient(135deg,#e1268c_0%,#6b46f2_58%,#3b82f6_100%)] text-white"
                        : "rounded-bl-md border border-black/[0.06] bg-white/95 text-slate-900"
                    }`}
                  >
                    <p>{msg.text}</p>
                    {msg.attachmentName && (
                      <div className="mt-2.5 flex items-center gap-2.5 rounded-xl bg-white px-3 py-2 text-slate-900">
                        <FileText className="h-4 w-4 shrink-0 text-[var(--accent-indigo)]" />
                        <div className="min-w-0">
                          <div className="truncate text-[12px] font-medium">{msg.attachmentName}</div>
                          <div className="text-[10.5px] text-slate-500">{msg.attachmentSize}</div>
                        </div>
                      </div>
                    )}
                    <div
                      className={`mt-1.5 flex items-center justify-end gap-1 font-mono text-[10px] tabular-nums ${
                        isOutbound ? "text-white/80" : "text-slate-400"
                      }`}
                    >
                      <span>{msg.time}</span>
                      {isOutbound && <CheckCheck className="h-3 w-3" />}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {sendNote && (
            <div className="mx-5 mb-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-1.5 text-[11.5px] text-amber-900">
              {sendNote}
            </div>
          )}

          {templatePickerOpen && (
            <div className="mx-5 mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/80 px-3 py-2 text-[11.5px]">
              <Tag className="h-3.5 w-3.5 text-indigo-600" />
              <span className="font-medium text-indigo-950">Quick Template:</span>
              {[
                "Hi! Your appointment is confirmed for tomorrow at 10:30 AM.",
                "Here is our clinic location & timings: Mon–Sat 9:30 AM–8:00 PM.",
                "Thank you for your payment! Your order is confirmed.",
              ].map((tpl, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setComposerText(tpl);
                    setTemplatePickerOpen(false);
                  }}
                  className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-indigo-700 shadow-xs hover:bg-indigo-100"
                >
                  Insert #{i + 1}
                </button>
              ))}
            </div>
          )}

          {/* Composer Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-black/[0.06] p-4"
          >
            <button
              type="button"
              title="Insert template message"
              onClick={() => setTemplatePickerOpen((v) => !v)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-white text-slate-600 hover:bg-slate-50"
            >
              <FileText className="h-4 w-4" />
            </button>
            <button
              type="button"
              title={recording ? "Stop & attach voice note" : "Record voice note"}
              onClick={() => {
                if (recording) {
                  setRecording(false);
                  setComposerText("🎤 Voice note (0:14) — Sent to customer");
                } else {
                  setRecording(true);
                  setSendNote("Recording voice note… click the mic button again to attach.");
                }
              }}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition ${
                recording
                  ? "border-rose-300 bg-rose-50 text-rose-600 animate-pulse"
                  : "border-black/[0.08] bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Mic className="h-4 w-4" />
            </button>
            <input
              id="inbox-reply-input"
              name="inboxReply"
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              placeholder={
                replyMode === "ai"
                  ? "Type a message or edit AI reply…"
                  : "Type a manual human reply…"
              }
              className="h-11 flex-1 rounded-full border border-black/[0.08] bg-white/95 px-4 text-[13px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="brand-gradient-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition-[filter,transform] active:scale-[0.96]"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
