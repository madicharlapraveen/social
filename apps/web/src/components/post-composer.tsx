"use client";

import { useState } from "react";
import { Check, Download, Image as ImageIcon, X } from "lucide-react";
import { PlatformIcon } from "@/components/platform-icon";
import {
  PLATFORM_CAPTION_LIMITS,
  PLATFORM_IMAGE_PRESETS,
  validateCaptionForPlatform,
  type ImageDimensionPreset,
  type SupportedPlatformName,
} from "@social/core";
import type { MediaAsset } from "@/lib/media-types";
import { WEEK_DAYS } from "@/lib/preview-data";

export interface ComposedPostPayload {
  title: string;
  platforms: SupportedPlatformName[];
  sharedCaption: string;
  platformCaptions: Partial<Record<SupportedPlatformName, string>>;
  altText: string;
  dayLabel: string;
  timeLabel: string;
  mediaIds: string[];
  intent: "draft" | "pending_approval";
}

interface PostComposerProps {
  open: boolean;
  brandName: string;
  brandInitials: string;
  brandColor: string;
  mediaAssets: MediaAsset[];
  initialMediaId?: string | null;
  onClose: () => void;
  onSubmit: (payload: ComposedPostPayload) => void;
}

const ALL_PLATFORMS: SupportedPlatformName[] = ["Instagram", "Facebook", "LinkedIn", "X", "YouTube"];

export function PostComposer({
  open,
  brandName,
  brandInitials,
  brandColor,
  mediaAssets,
  initialMediaId,
  onClose,
  onSubmit,
}: PostComposerProps) {
  const [title, setTitle] = useState("");
  const [platforms, setPlatforms] = useState<SupportedPlatformName[]>(["Instagram"]);
  const [sharedCaption, setSharedCaption] = useState("");
  const [useVariants, setUseVariants] = useState(false);
  const [platformCaptions, setPlatformCaptions] = useState<
    Partial<Record<SupportedPlatformName, string>>
  >({});
  const [previewPlatform, setPreviewPlatform] = useState<SupportedPlatformName>("Instagram");
  const [altText, setAltText] = useState("");
  const [dayLabel, setDayLabel] = useState(WEEK_DAYS[6] ?? "Sun 27");
  const [timeLabel, setTimeLabel] = useState("10:00 AM");
  const [selectedMediaIds, setSelectedMediaIds] = useState<string[]>(
    initialMediaId ? [initialMediaId] : []
  );
  const [error, setError] = useState<string | null>(null);
  const [selectedPresetByPlatform, setSelectedPresetByPlatform] = useState<
    Partial<Record<SupportedPlatformName, string>>
  >({});

  if (!open) return null;

  const effectivePreviewPlatform = platforms.includes(previewPlatform)
    ? previewPlatform
    : platforms[0] ?? "Instagram";

  const platformPresets = PLATFORM_IMAGE_PRESETS[effectivePreviewPlatform];
  const activePreset: ImageDimensionPreset =
    platformPresets.find((p) => p.id === selectedPresetByPlatform[effectivePreviewPlatform]) ??
    platformPresets[0]!;

  const allSelected = platforms.length === ALL_PLATFORMS.length;

  const activeCaption = useVariants
    ? (platformCaptions[effectivePreviewPlatform] ?? sharedCaption)
    : sharedCaption;

  const attachedAsset = mediaAssets.find((m) => selectedMediaIds.includes(m.id)) ?? null;

  function handleSelectAllToggle() {
    if (allSelected) {
      setPlatforms(["Instagram"]);
      setPreviewPlatform("Instagram");
    } else {
      setPlatforms([...ALL_PLATFORMS]);
    }
  }

  function handleExportResizedPng() {
    if (!attachedAsset || !attachedAsset.previewUrl || attachedAsset.kind !== "image") {
      setError("Upload a local image in Media Library first to export a resized PNG.");
      return;
    }
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = activePreset.width;
      canvas.height = activePreset.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const srcRatio = img.naturalWidth / img.naturalHeight;
      const dstRatio = activePreset.width / activePreset.height;
      let sx = 0;
      let sy = 0;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;

      if (srcRatio > dstRatio) {
        sw = img.naturalHeight * dstRatio;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = img.naturalWidth / dstRatio;
        sy = (img.naturalHeight - sh) / 2;
      }

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, activePreset.width, activePreset.height);
      const link = document.createElement("a");
      link.download = `${effectivePreviewPlatform.toLowerCase()}-${activePreset.width}x${activePreset.height}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    img.src = attachedAsset.previewUrl;
  }

  function togglePlatform(platform: SupportedPlatformName) {
    setPlatforms((prev) => {
      if (prev.includes(platform)) {
        if (prev.length === 1) return prev;
        return prev.filter((p) => p !== platform);
      }
      return [...prev, platform];
    });
    setPreviewPlatform(platform);
  }

  function toggleMedia(id: string) {
    setSelectedMediaIds((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  }

  function handleSave(intent: "draft" | "pending_approval") {
    if (title.trim().length < 2) {
      setError("Add a short title (at least 2 characters).");
      return;
    }
    for (const platform of platforms) {
      const text = useVariants ? (platformCaptions[platform] ?? sharedCaption) : sharedCaption;
      const check = validateCaptionForPlatform(platform, text);
      if (!check.valid) {
        setError(`${platform} caption exceeds its ${check.limit} character limit.`);
        return;
      }
    }
    setError(null);
    onSubmit({
      title: title.trim(),
      platforms,
      sharedCaption: sharedCaption.trim(),
      platformCaptions,
      altText: altText.trim(),
      dayLabel,
      timeLabel,
      mediaIds: selectedMediaIds,
      intent,
    });
    setTitle("");
    setSharedCaption("");
    setPlatformCaptions({});
    setAltText("");
    setSelectedMediaIds([]);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-3 backdrop-blur-[3px] sm:p-5">
      <div className="glass-card flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-4">
          <div>
            <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">Post Composer</h3>
            <p className="text-[12px] text-[var(--text-muted)]">
              Preview mode — drafts save locally without calling live social APIs
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-black/5"
            aria-label="Close composer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Two-column Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 lg:grid-cols-[1.25fr_0.9fr]">
          {/* Left: Form */}
          <div className="space-y-4">
            {/* Platforms */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="text-[12px] font-medium text-[var(--text-secondary)]">
                  Destinations ({platforms.length}/{ALL_PLATFORMS.length})
                </div>
                <button
                  type="button"
                  onClick={handleSelectAllToggle}
                  className="text-[11.5px] font-medium text-[var(--accent-indigo)] hover:underline"
                >
                  {allSelected ? "Reset to Instagram only" : "Post to all platforms"}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {ALL_PLATFORMS.map((platform) => {
                  const active = platforms.includes(platform);
                  return (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => togglePlatform(platform)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                        active
                          ? "border-[var(--accent-indigo)] bg-indigo-50/90 text-[var(--accent-indigo)]"
                          : "border-black/[0.08] bg-white/80 text-[var(--text-secondary)] hover:bg-white"
                      }`}
                    >
                      <PlatformIcon platform={platform} className="h-4 w-4 shrink-0" />
                      <span>{platform}</span>
                    </button>
                  );
                })}
              </div>
              {platforms.includes("X") && (
                <p className="mt-1.5 text-[11px] text-amber-700">
                  X note: standard posts are limited to 280 chars; automated publishing via X API requires a paid X Developer tier.
                </p>
              )}
            </div>

            {/* Title */}
            <div>
              <label
                htmlFor="composer-title"
                className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Internal title
              </label>
              <input
                id="composer-title"
                name="composerTitle"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Weekend clinic hours reminder"
                className="h-10 w-full rounded-xl border border-black/[0.08] bg-white/90 px-3 text-[13px] outline-none focus:border-[var(--accent-indigo)]/60"
              />
            </div>

            {/* Caption + Variant Toggle */}
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor="composer-caption"
                  className="text-[12px] font-medium text-[var(--text-secondary)]"
                >
                  {useVariants
                    ? `Caption for ${effectivePreviewPlatform}`
                    : "Shared caption"}
                </label>
                <button
                  type="button"
                  onClick={() => setUseVariants((v) => !v)}
                  className="text-[11.5px] font-medium text-[var(--accent-indigo)] hover:underline"
                >
                  {useVariants ? "Use one shared caption" : "Customize per platform"}
                </button>
              </div>
              <textarea
                id="composer-caption"
                name="composerCaption"
                rows={4}
                value={activeCaption}
                onChange={(e) => {
                  const val = e.target.value;
                  if (useVariants) {
                    setPlatformCaptions((prev) => ({
                      ...prev,
                      [effectivePreviewPlatform]: val,
                    }));
                  } else {
                    setSharedCaption(val);
                  }
                }}
                placeholder="Write a clear caption with approved facts only..."
                className="w-full rounded-xl border border-black/[0.08] bg-white/90 p-3 text-[13px] leading-relaxed outline-none focus:border-[var(--accent-indigo)]/60"
              />
              <div className="mt-1 flex items-center justify-between font-mono text-[11px] tabular-nums">
                <span className="text-[var(--text-muted)]">
                  Limit ({effectivePreviewPlatform}): {PLATFORM_CAPTION_LIMITS[effectivePreviewPlatform]}
                </span>
                <span
                  className={
                    activeCaption.length > PLATFORM_CAPTION_LIMITS[effectivePreviewPlatform]
                      ? "text-red-600 font-medium"
                      : "text-[var(--text-muted)]"
                  }
                >
                  {activeCaption.length} chars
                </span>
              </div>
            </div>

            {/* Media Picker */}
            <div>
              <div className="mb-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
                Attach media from library
              </div>
              <div className="flex flex-wrap gap-2">
                {mediaAssets.map((asset) => {
                  const selected = selectedMediaIds.includes(asset.id);
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => toggleMedia(asset.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors ${
                        selected
                          ? "border-[var(--accent-indigo)] bg-indigo-50 text-[var(--accent-indigo)]"
                          : "border-black/[0.08] bg-white/80 text-[var(--text-secondary)]"
                      }`}
                    >
                      {selected ? <Check className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}
                      <span className="max-w-[140px] truncate">{asset.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Alt Text & Schedule */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label
                  htmlFor="composer-day"
                  className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
                >
                  Day
                </label>
                <select
                  id="composer-day"
                  name="composerDay"
                  value={dayLabel}
                  onChange={(e) => setDayLabel(e.target.value)}
                  className="h-9 w-full rounded-xl border border-black/[0.08] bg-white px-2.5 text-[12.5px] outline-none"
                >
                  {WEEK_DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-1">
                <label
                  htmlFor="composer-time"
                  className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
                >
                  Time (IST)
                </label>
                <select
                  id="composer-time"
                  name="composerTime"
                  value={timeLabel}
                  onChange={(e) => setTimeLabel(e.target.value)}
                  className="h-9 w-full rounded-xl border border-black/[0.08] bg-white px-2.5 text-[12.5px] outline-none"
                >
                  <option value="9:30 AM">9:30 AM</option>
                  <option value="12:30 PM">12:30 PM</option>
                  <option value="3:30 PM">3:30 PM</option>
                  <option value="6:30 PM">6:30 PM</option>
                </select>
              </div>
              <div className="sm:col-span-1">
                <label
                  htmlFor="composer-alt"
                  className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
                >
                  Alt text
                </label>
                <input
                  id="composer-alt"
                  name="composerAlt"
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  placeholder="Optional"
                  className="h-9 w-full rounded-xl border border-black/[0.08] bg-white px-2.5 text-[12.5px] outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] text-red-700">
                {error}
              </div>
            )}
          </div>

          {/* Right: Live Preview */}
          <div className="flex flex-col rounded-2xl border border-black/[0.06] bg-white/60 p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[var(--text-muted)]">Live preview</span>
              <div className="flex flex-wrap gap-1">
                {platforms.map((platform) => (
                  <button
                    key={platform}
                    type="button"
                    onClick={() => setPreviewPlatform(platform)}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${
                      effectivePreviewPlatform === platform
                        ? "bg-[var(--text-primary)] text-white"
                        : "bg-white/80 text-[var(--text-secondary)]"
                    }`}
                  >
                    <PlatformIcon platform={platform} className="h-3 w-3 shrink-0" />
                    <span>{platform}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2026 Dimension Preset Selector */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/[0.06] bg-white/75 p-2">
              <select
                id="composer-image-preset"
                name="imagePreset"
                aria-label="Image dimension preset"
                value={activePreset.id}
                onChange={(e) =>
                  setSelectedPresetByPlatform((prev) => ({
                    ...prev,
                    [effectivePreviewPlatform]: e.target.value,
                  }))
                }
                className="min-w-0 flex-1 rounded-lg border border-black/[0.08] bg-white px-2 py-1 text-[11.5px] font-medium text-[var(--text-primary)] outline-none"
              >
                {platformPresets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label} · {preset.width}×{preset.height}
                  </option>
                ))}
              </select>
              {attachedAsset && attachedAsset.previewUrl && attachedAsset.kind === "image" && (
                <button
                  type="button"
                  onClick={handleExportResizedPng}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-[var(--accent-indigo)] hover:bg-indigo-100"
                >
                  <Download className="h-3 w-3" />
                  <span>Resize PNG</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-hidden rounded-xl border border-black/[0.07] bg-white shadow-sm">
              <div className="flex items-center gap-2.5 border-b border-black/[0.05] p-3">
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-semibold text-white"
                  style={{ backgroundColor: brandColor }}
                >
                  {brandInitials}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[12.5px] font-semibold text-[var(--text-primary)]">
                    {brandName}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">
                    {effectivePreviewPlatform} · {activePreset.width}×{activePreset.height} · {dayLabel}
                  </div>
                </div>
              </div>

              {attachedAsset ? (
                <div
                  className="relative w-full overflow-hidden bg-slate-100"
                  style={{ aspectRatio: activePreset.ratio, maxHeight: "280px" }}
                >
                  {attachedAsset.previewUrl && attachedAsset.kind === "image" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={attachedAsset.previewUrl}
                      alt={altText || attachedAsset.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-indigo-50 via-violet-50 to-pink-50 text-[var(--text-muted)]">
                      <ImageIcon className="h-6 w-6" />
                      <span className="mt-1 font-mono text-[10.5px]">
                        {activePreset.width}×{activePreset.height} ({activePreset.note})
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className="mx-auto flex w-full items-center justify-center bg-slate-50 px-4 text-center text-[11.5px] text-[var(--text-muted)]"
                  style={{ aspectRatio: activePreset.ratio, maxHeight: "180px" }}
                >
                  Target canvas: {activePreset.width}×{activePreset.height} ({activePreset.note})
                </div>
              )}

              <div className="p-3 text-[12.5px] leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap">
                {activeCaption || (
                  <span className="text-[var(--text-muted)]">Your caption preview appears here...</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-black/[0.08] bg-white px-4 py-2 text-[13px] font-medium text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSave("draft")}
              className="rounded-xl border border-black/[0.1] bg-white px-4 py-2 text-[13px] font-medium text-[var(--text-primary)] hover:bg-slate-50"
            >
              Save draft
            </button>
            <button
              type="button"
              onClick={() => handleSave("pending_approval")}
              className="brand-gradient-btn rounded-xl px-4 py-2 text-[13px] font-medium text-white"
            >
              Request approval
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
