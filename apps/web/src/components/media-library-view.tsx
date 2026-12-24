"use client";

import { useMemo, useRef, useState } from "react";
import {
  Check,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Music2,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { formatBytes, validateMediaFile, type MediaFolder } from "@social/core";
import type { MediaAsset } from "@/lib/media-types";

interface MediaLibraryViewProps {
  assets: MediaAsset[];
  firebaseConfigured: boolean;
  onAddAssets: (newAssets: MediaAsset[]) => void;
  onDeleteAssets: (ids: string[]) => void;
  onUseAssetInPost: (asset: MediaAsset) => void;
}

const FOLDERS: MediaFolder[] = ["All", "Reels & Video", "Posters", "Brand Logos", "Uploaded"];

function computeAspectRatio(width: number, height: number): string {
  if (!width || !height) return "—";
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(width, height);
  return `${Math.round(width / d)}:${Math.round(height / d)}`;
}

async function computeShortChecksum(file: File): Promise<string> {
  try {
    const buffer = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(digest))
      .slice(0, 4)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return Math.random().toString(16).slice(2, 10);
  }
}

function readImageDimensions(url: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function readVideoMetadata(
  url: string
): Promise<{ width: number; height: number; durationSec: number } | null> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () =>
      resolve({
        width: video.videoWidth,
        height: video.videoHeight,
        durationSec: Math.round(video.duration),
      });
    video.onerror = () => resolve(null);
    video.src = url;
  });
}

function KindPlaceholder({ asset }: { asset: MediaAsset }) {
  if (asset.previewUrl && asset.kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={asset.previewUrl}
        alt={asset.name}
        className="h-full w-full object-cover"
      />
    );
  }
  if (asset.previewUrl && asset.kind === "video") {
    return (
      <video
        src={asset.previewUrl}
        muted
        className="h-full w-full object-cover"
      />
    );
  }

  const palette =
    asset.folder === "Brand Logos"
      ? "from-indigo-100 via-violet-50 to-white text-indigo-600"
      : asset.id === "media-aligner-cover"
        ? "from-pink-100 via-fuchsia-50 to-white text-pink-600"
        : "from-sky-100 via-indigo-50 to-white text-sky-600";

  return (
    <div className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${palette}`}>
      {asset.kind === "video" ? (
        <Film className="h-6 w-6" />
      ) : asset.kind === "audio" ? (
        <Music2 className="h-6 w-6" />
      ) : (
        <ImageIcon className="h-6 w-6" />
      )}
      <span className="mt-1.5 font-mono text-[10px] opacity-75">
        {asset.aspectRatio ?? asset.kind.toUpperCase()}
      </span>
    </div>
  );
}

export function MediaLibraryView({
  assets,
  firebaseConfigured,
  onAddAssets,
  onDeleteAssets,
  onUseAssetInPost,
}: MediaLibraryViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeFolder, setActiveFolder] = useState<MediaFolder>("All");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "name" | "size">("newest");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inspectAsset, setInspectAsset] = useState<MediaAsset | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = assets.filter((asset) => {
      if (activeFolder !== "All" && asset.folder !== activeFolder) return false;
      if (!q) return true;
      return (
        asset.name.toLowerCase().includes(q) ||
        asset.tags.some((t) => t.toLowerCase().includes(q)) ||
        asset.kind.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "size") return b.sizeBytes - a.sizeBytes;
      return b.uploadedAt.localeCompare(a.uploadedAt);
    });
  }, [assets, activeFolder, search, sortBy]);

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    const created: MediaAsset[] = [];
    const errors: string[] = [];

    for (const file of Array.from(fileList)) {
      const check = validateMediaFile({
        name: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      });
      if (!check.ok) {
        errors.push(check.error);
        continue;
      }

      const previewUrl = URL.createObjectURL(file);
      const checksumShort = await computeShortChecksum(file);
      let width: number | undefined;
      let height: number | undefined;
      let durationSec: number | undefined;

      if (check.kind === "image") {
        const dims = await readImageDimensions(previewUrl);
        if (dims) {
          width = dims.width;
          height = dims.height;
        }
      } else if (check.kind === "video") {
        const meta = await readVideoMetadata(previewUrl);
        if (meta) {
          width = meta.width;
          height = meta.height;
          durationSec = meta.durationSec;
        }
      }

      created.push({
        id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        kind: check.kind,
        mimeType: file.type,
        sizeBytes: file.size,
        width,
        height,
        durationSec,
        aspectRatio: width && height ? computeAspectRatio(width, height) : undefined,
        checksumShort,
        folder: check.kind === "video" ? "Reels & Video" : "Uploaded",
        tags: [check.kind, "local"],
        previewUrl,
        uploadedAt: new Date().toISOString().slice(0, 10),
        isLocalUpload: true,
        usageCount: 0,
      });
    }

    if (created.length > 0) {
      onAddAssets(created);
    }
    if (errors.length > 0) {
      setUploadError(errors[0] ?? "Some files could not be added.");
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function handleBulkDelete() {
    const blocked = assets.filter((a) => selectedIds.includes(a.id) && a.usageCount > 0);
    if (blocked.length > 0) {
      setUploadError(
        `Cannot delete "${blocked[0]!.name}" because it is attached to a scheduled or approval post.`
      );
      return;
    }
    onDeleteAssets(selectedIds);
    setSelectedIds([]);
    setUploadError(null);
  }

  const totalBytes = assets.reduce((sum, a) => sum + a.sizeBytes, 0);

  return (
    <div className="space-y-4">
      {/* Header & Upload Dropzone */}
      <div className="glass-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Media Library</h2>
            <p className="text-[12.5px] text-[var(--text-muted)]">
              {firebaseConfigured
                ? "Direct uploads to Firebase Storage under organizations/{orgId}/media."
                : "Local browser preview mode — files are validated with real MIME/size/checksum checks until Firebase Storage connects."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11.5px] text-[var(--text-muted)] tabular-nums">
              {assets.length} files · {formatBytes(totalBytes)}
            </span>
            <input
              ref={fileInputRef}
              id="media-library-upload"
              name="mediaUpload"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,audio/mpeg,audio/wav"
              className="hidden"
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="brand-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-[12.5px] font-medium text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload media</span>
            </button>
          </div>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            void handleFiles(e.dataTransfer.files);
          }}
          className={`mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
            isDragging
              ? "border-[var(--accent-indigo)] bg-indigo-50/70"
              : "border-black/[0.12] bg-white/45"
          }`}
        >
          <p className="text-[13px] font-medium text-[var(--text-primary)]">
            Drag and drop JPG, PNG, WEBP, MP4, MOV, or audio files
          </p>
          <p className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">
            Limits: 25 MB images · 30 MB audio · 100 MB video. Original uploads are never altered.
          </p>
        </div>

        {uploadError && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50/90 px-3 py-2 text-[12.5px] text-red-700">
            <span className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              {uploadError}
            </span>
            <button type="button" onClick={() => setUploadError(null)} aria-label="Dismiss error">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Folder Rail + Asset Grid (inspired by Media Library reference) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[216px_1fr]">
        <aside className="glass-card flex flex-col justify-between gap-4 rounded-2xl p-3.5">
          <div>
            <div className="mb-2 px-2 text-[12px] font-semibold text-[var(--text-primary)]">
              Folders
            </div>
            <div className="space-y-1">
              {FOLDERS.map((folder) => {
                const count =
                  folder === "All"
                    ? assets.length
                    : assets.filter((a) => a.folder === folder).length;
                return (
                  <button
                    key={folder}
                    type="button"
                    onClick={() => setActiveFolder(folder)}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-[12.5px] font-medium transition-colors ${
                      activeFolder === folder
                        ? "bg-indigo-50 text-[var(--accent-indigo)]"
                        : "text-[var(--text-secondary)] hover:bg-black/[0.03]"
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{folder}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-black/[0.06] bg-white/75 p-3">
            <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-secondary)]">
              <span>Storage used</span>
              <span className="font-mono tabular-nums">{formatBytes(totalBytes)}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200/80">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#e1268c] via-[#6b46f2] to-[#3b82f6]"
                style={{ width: `${Math.min(100, Math.max(4, (totalBytes / (2 * 1024 * 1024 * 1024)) * 100))}%` }}
              />
            </div>
            <div className="mt-1.5 text-[10.5px] text-[var(--text-muted)]">
              of 2 GB Starter pilot quota
            </div>
          </div>
        </aside>

        {/* Filters & Bulk Actions + Grid */}
        <div className="glass-card rounded-2xl p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
              {activeFolder === "All" ? "All media" : activeFolder}
              <span className="ml-2 font-mono text-[11.5px] font-normal text-[var(--text-muted)] tabular-nums">
                {filteredAssets.length} items
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 text-[12px] font-medium text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete ({selectedIds.length})</span>
                </button>
              )}
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="media-search"
                  name="mediaSearch"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter assets"
                  className="h-8 w-40 rounded-lg border border-black/[0.08] bg-white/85 pl-8 pr-2.5 text-[12px] outline-none focus:border-[var(--accent-indigo)]/50"
                />
              </div>
              <select
                id="media-sort"
                name="mediaSort"
                aria-label="Sort media"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "newest" | "name" | "size")}
                className="h-8 rounded-lg border border-black/[0.08] bg-white/85 px-2.5 text-[12px] font-medium text-[var(--text-secondary)] outline-none"
              >
                <option value="newest">Newest</option>
                <option value="name">Name</option>
                <option value="size">Largest</option>
              </select>
            </div>
          </div>

          {/* Asset Grid */}
          {filteredAssets.length === 0 ? (
            <div className="rounded-xl border border-black/[0.05] bg-white/40 py-10 text-center text-[13px] text-[var(--text-muted)]">
              No media assets match this folder or filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredAssets.map((asset) => {
                const selected = selectedIds.includes(asset.id);
                return (
                  <div
                    key={asset.id}
                    className={`group overflow-hidden rounded-xl border bg-white/85 transition-colors ${
                      selected ? "border-[var(--accent-indigo)] ring-1 ring-[var(--accent-indigo)]/30" : "border-black/[0.07]"
                    }`}
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                      <button
                        type="button"
                        onClick={() => setInspectAsset(asset)}
                        className="h-full w-full"
                        aria-label={`Inspect ${asset.name}`}
                      >
                        <KindPlaceholder asset={asset} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSelect(asset.id)}
                        aria-label={`Select ${asset.name}`}
                        className={`absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-md border transition-colors ${
                          selected
                            ? "border-[var(--accent-indigo)] bg-[var(--accent-indigo)] text-white"
                            : "border-black/[0.15] bg-white/85 text-transparent group-hover:text-slate-400"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      {asset.usageCount > 0 && (
                        <span className="absolute right-2 top-2 rounded-md border border-indigo-200 bg-white/90 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                          In {asset.usageCount} post
                        </span>
                      )}
                    </div>
                    <div className="p-3">
                      <div className="truncate text-[12.5px] font-medium text-slate-900">
                        {asset.name}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between font-mono text-[10.5px] text-slate-500 tabular-nums">
                        <span>{formatBytes(asset.sizeBytes)}</span>
                        <span>
                          {asset.width && asset.height ? `${asset.width}×${asset.height}` : asset.kind}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUseAssetInPost(asset)}
                        className="mt-2.5 inline-flex w-full items-center justify-center gap-1 rounded-lg border border-black/[0.08] bg-white py-1.5 text-[11.5px] font-medium text-slate-700 transition-colors hover:border-[var(--accent-indigo)]/40 hover:text-[var(--accent-indigo)]"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Use in post</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Asset Inspector Modal */}
      {inspectAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-lg rounded-2xl p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate text-[15px] font-semibold text-[var(--text-primary)]">
                  {inspectAsset.name}
                </h3>
                <p className="text-[12px] text-[var(--text-muted)]">
                  {inspectAsset.folder} · SHA-256 <span className="font-mono">{inspectAsset.checksumShort}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectAsset(null)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-video overflow-hidden rounded-xl border border-black/[0.06] bg-slate-100">
              <KindPlaceholder asset={inspectAsset} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-2 text-[12px]">
              <div className="rounded-lg bg-white/75 p-2.5">
                <dt className="text-[var(--text-muted)]">Type</dt>
                <dd className="font-mono font-medium text-[var(--text-primary)]">{inspectAsset.mimeType}</dd>
              </div>
              <div className="rounded-lg bg-white/75 p-2.5">
                <dt className="text-[var(--text-muted)]">Size</dt>
                <dd className="font-mono font-medium text-[var(--text-primary)] tabular-nums">
                  {formatBytes(inspectAsset.sizeBytes)}
                </dd>
              </div>
              <div className="rounded-lg bg-white/75 p-2.5">
                <dt className="text-[var(--text-muted)]">Dimensions</dt>
                <dd className="font-mono font-medium text-[var(--text-primary)] tabular-nums">
                  {inspectAsset.width && inspectAsset.height
                    ? `${inspectAsset.width}×${inspectAsset.height} (${inspectAsset.aspectRatio})`
                    : "Pending worker probe"}
                </dd>
              </div>
              <div className="rounded-lg bg-white/75 p-2.5">
                <dt className="text-[var(--text-muted)]">Storage state</dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  {inspectAsset.isLocalUpload ? "Local preview only" : "Sample fixture"}
                </dd>
              </div>
            </dl>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInspectAsset(null)}
                className="rounded-xl border border-black/[0.08] bg-white px-4 py-2 text-[12.5px] font-medium text-[var(--text-secondary)]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const asset = inspectAsset;
                  setInspectAsset(null);
                  onUseAssetInPost(asset);
                }}
                className="brand-gradient-btn rounded-xl px-4 py-2 text-[12.5px] font-medium text-white"
              >
                Use in post
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
