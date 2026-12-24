"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, FileText, Globe, Plus, Trash2, Upload } from "lucide-react";
import type { BrandKit } from "@/lib/brand-kit-types";
import { getFirebaseAuth } from "@/lib/firebase-client";

interface KnowledgeDoc {
  id: string;
  name: string;
  kind: "Website" | "PDF" | "CSV" | "Document";
  passages: number;
}

interface KnowledgeMedia {
  id: string;
  name: string;
  caption: string;
  kind: "image" | "video";
  previewUrl: string;
}

interface KnowledgeViewProps {
  brandName: string;
  brandKit: BrandKit;
  onUpdate: (next: BrandKit) => void;
}

export function KnowledgeView({ brandName, brandKit, onUpdate }: KnowledgeViewProps) {
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);

  const [docs, setDocs] = useState<KnowledgeDoc[]>([
    ...(brandKit.website
      ? [
          {
            id: "doc-site",
            name: brandKit.website.replace(/^https?:\/\//, ""),
            kind: "Website" as const,
            passages: 5,
          },
        ]
      : []),
  ]);
  const [media, setMedia] = useState<KnowledgeMedia[]>([]);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [mediaCaption, setMediaCaption] = useState("");
  const [newMemory, setNewMemory] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const loadKnowledge = useCallback(async () => {
    try {
      const user = getFirebaseAuth()?.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch("/api/knowledge", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        documents?: Array<{ id: string; title: string; kind: string; passagesCount: number }>;
        memory?: Array<{ id: string; fact: string }>;
      };
      if (data.documents && data.documents.length > 0) {
        setDocs(
          data.documents.map((d) => ({
            id: d.id,
            name: d.title,
            kind: d.kind === "Website" ? "Website" : "Document",
            passages: d.passagesCount || 1,
          }))
        );
      }
      if (data.memory && data.memory.length > 0) {
        onUpdate({
          ...brandKit,
          approvedFacts: data.memory.map((m) => m.fact),
        });
      }
    } catch {
      // Keep local preview functional
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void loadKnowledge();
  }, [loadKnowledge]);

  async function handleUploadDoc(file: File | null) {
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase();
    const kind: KnowledgeDoc["kind"] =
      ext === "pdf" ? "PDF" : ext === "csv" ? "CSV" : "Document";

    let textContent = file.name;
    if (ext === "txt" || ext === "csv" || ext === "md") {
      try {
        textContent = await file.text();
      } catch {
        textContent = file.name;
      }
    }

    const user = getFirebaseAuth()?.currentUser;
    if (user) {
      const token = await user.getIdToken();
      const res = await fetch("/api/knowledge", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: file.name,
          kind: "Document",
          content: textContent,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          document: { id: string; title: string; passagesCount: number };
        };
        setDocs((prev) => [
          {
            id: data.document.id,
            name: data.document.title,
            kind,
            passages: data.document.passagesCount || 1,
          },
          ...prev,
        ]);
        setNotice(`Saved "${file.name}" (${data.document.passagesCount} passages) to Firestore for Gemini AI.`);
        return;
      }
    }

    setDocs((prev) => [
      { id: `doc-${Date.now()}`, name: file.name, kind, passages: 1 },
      ...prev,
    ]);
    setNotice(`Added "${file.name}" locally (sign in to persist to Firestore).`);
  }

  function handleAddMedia() {
    if (!pendingFile) {
      setNotice("Choose a photo or video file first.");
      return;
    }
    const kind: "image" | "video" = pendingFile.type.startsWith("video/") ? "video" : "image";
    const previewUrl = URL.createObjectURL(pendingFile);
    setMedia((prev) => [
      {
        id: `km-${Date.now()}`,
        name: pendingFile.name,
        caption: mediaCaption.trim() || pendingFile.name,
        kind,
        previewUrl,
      },
      ...prev,
    ]);
    setPendingFile(null);
    setMediaCaption("");
    setNotice(`Saved "${pendingFile.name}" in local preview.`);
  }

  async function handleAddFact() {
    const clean = newMemory.trim();
    if (!clean) return;
    onUpdate({
      ...brandKit,
      approvedFacts: [...brandKit.approvedFacts, clean],
    });
    setNewMemory("");

    const user = getFirebaseAuth()?.currentUser;
    if (user) {
      const token = await user.getIdToken();
      await fetch("/api/knowledge", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ entryType: "memory", fact: clean }),
      });
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
            Knowledge
          </h2>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            What the agent answers from for {brandName}: your documents and the facts it has picked up.
          </p>
        </div>

        <div>
          <input
            ref={docInputRef}
            id="knowledge-doc-upload"
            name="knowledgeDoc"
            type="file"
            accept=".pdf,.csv,.txt,.doc,.docx,.xlsx"
            className="hidden"
            onChange={(e) => {
              handleUploadDoc(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => docInputRef.current?.click()}
            className="brand-gradient-btn inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[13px] font-medium text-white"
          >
            <Upload className="h-4 w-4" />
            <span>Upload document</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-2 text-[12px] text-amber-900">
          {notice}
        </div>
      )}

      {/* Section 1: Documents */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Documents</h3>
          <span className="font-mono text-[12px] text-[var(--text-muted)] tabular-nums">
            {docs.length}
          </span>
        </div>

        {docs.length === 0 ? (
          <div className="glass-card rounded-2xl px-5 py-7 text-center text-[13px] text-[var(--text-muted)]">
            No documents yet. Upload a brochure, price list, or policy PDF to ground your AI replies.
          </div>
        ) : (
          <div className="space-y-2">
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="glass-card flex items-center justify-between gap-4 rounded-2xl px-4 py-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[var(--accent-indigo)]">
                    {doc.kind === "Website" ? (
                      <Globe className="h-4 w-4" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">
                      {doc.name}
                    </span>
                    <span className="text-[12px] text-[var(--text-muted)]">{doc.kind}</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <span className="font-mono text-[12px] text-[var(--text-muted)] tabular-nums">
                    {doc.passages} passage{doc.passages === 1 ? "" : "s"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDocs((prev) => prev.filter((d) => d.id !== doc.id))}
                    aria-label={`Remove ${doc.name}`}
                    className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 2: Photos and videos */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
            Photos and videos
          </h3>
          <span className="font-mono text-[12px] text-[var(--text-muted)] tabular-nums">
            {media.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={mediaInputRef}
            id="knowledge-media-file"
            name="knowledgeMedia"
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => setPendingFile(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            onClick={() => mediaInputRef.current?.click()}
            className="h-9 rounded-xl border border-black/[0.1] bg-white px-3.5 text-[12.5px] font-medium text-slate-800 hover:bg-slate-50"
          >
            Choose File
          </button>
          <span className="max-w-[160px] truncate text-[12.5px] text-[var(--text-muted)]">
            {pendingFile ? pendingFile.name : "No file chosen"}
          </span>
          <input
            id="knowledge-media-caption"
            name="mediaCaption"
            value={mediaCaption}
            onChange={(e) => setMediaCaption(e.target.value)}
            placeholder="Caption, e.g. Reception or demo video"
            className="h-9 min-w-[220px] flex-1 max-w-sm rounded-xl border border-black/[0.08] bg-white px-3 text-[12.5px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
          />
          <button
            type="button"
            onClick={handleAddMedia}
            className="brand-gradient-btn h-9 rounded-xl px-4 text-[12.5px] font-medium text-white"
          >
            Add photo or video
          </button>
        </div>

        {media.length === 0 ? (
          <p className="px-1 text-[12.5px] text-[var(--text-muted)]">
            Nothing yet. Add photos of your place, like the clinic, rooms, or products, or a short demo video, and the assistant can send them when a customer asks to see it.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-3 lg:grid-cols-4">
            {media.map((item) => (
              <div key={item.id} className="glass-card overflow-hidden rounded-2xl">
                <div className="relative aspect-[4/3] bg-slate-100">
                  {item.kind === "image" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.previewUrl} alt={item.caption} className="h-full w-full object-cover" />
                  ) : (
                    <video src={item.previewUrl} muted className="h-full w-full object-cover" />
                  )}
                  <button
                    type="button"
                    onClick={() => setMedia((prev) => prev.filter((m) => m.id !== item.id))}
                    aria-label={`Remove ${item.caption}`}
                    className="absolute right-2 top-2 rounded-lg bg-white/90 p-1 text-red-600 shadow-sm"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="truncate px-3 py-2 text-[12px] font-medium text-[var(--text-primary)]">
                  {item.caption}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Memory */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Memory</h3>
          <span className="font-mono text-[12px] text-[var(--text-muted)] tabular-nums">
            {brandKit.approvedFacts.length}
          </span>
        </div>

        <div className="flex gap-2">
          <input
            id="knowledge-memory-input"
            name="memoryFact"
            value={newMemory}
            onChange={(e) => setNewMemory(e.target.value)}
            placeholder="Add an approved fact the AI should remember…"
            className="h-9 flex-1 rounded-xl border border-black/[0.08] bg-white px-3 text-[12.5px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
          />
          <button
            type="button"
            onClick={handleAddFact}
            className="inline-flex h-9 items-center gap-1 rounded-xl bg-[var(--text-primary)] px-3.5 text-[12.5px] font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add fact
          </button>
        </div>

        {brandKit.approvedFacts.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-indigo-50 text-[var(--accent-indigo)]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="text-[14px] font-semibold text-[var(--text-primary)]">No memory yet</div>
            <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
              Facts the agent captures from conversations show up here.
            </p>
          </div>
        ) : (
          <div className="glass-card divide-y divide-black/[0.06] rounded-2xl px-4">
            {brandKit.approvedFacts.map((fact, idx) => (
              <div key={`${fact}-${idx}`} className="flex items-center justify-between gap-3 py-3 text-[13px] text-[var(--text-primary)]">
                <span>{fact}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate({
                      ...brandKit,
                      approvedFacts: brandKit.approvedFacts.filter((_, i) => i !== idx),
                    })
                  }
                  aria-label="Remove memory fact"
                  className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
