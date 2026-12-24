"use client";

import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Download,
  Lock,
  Plus,
  Redo2,
  Square,
  Trash2,
  Type,
  Undo2,
  Unlock,
} from "lucide-react";
import type { BrandKit } from "@/lib/brand-kit-types";
import type { MediaAsset } from "@/lib/media-types";

interface PosterLayer {
  id: string;
  kind: "text" | "badge" | "shape";
  text: string;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  fontSize: number; // scaled relative to 1080 width
  color: string;
  bgColor?: string;
  locked: boolean;
}

interface PosterPreset {
  id: string;
  label: string;
  width: number;
  height: number;
}

const POSTER_PRESETS: PosterPreset[] = [
  { id: "ig-3-4", label: "IG Portrait 3:4", width: 1080, height: 1440 },
  { id: "ig-4-5", label: "IG / LI Vertical 4:5", width: 1080, height: 1350 },
  { id: "sq-1-1", label: "Square 1:1", width: 1080, height: 1080 },
  { id: "story-9-16", label: "Story / Reel 9:16", width: 1080, height: 1920 },
  { id: "li-link", label: "LinkedIn Link", width: 1200, height: 627 },
  { id: "x-yt", label: "X / YouTube 16:9", width: 1280, height: 720 },
];

const BG_THEMES = [
  { id: "frost", label: "Frost", css: "linear-gradient(135deg, #f3e8ff 0%, #e0e7ff 50%, #fce7f3 100%)", stops: ["#f3e8ff", "#e0e7ff", "#fce7f3"] as [string, string, string] },
  { id: "aispace", label: "Aispace", css: "linear-gradient(135deg, #4f46e5 0%, #7c3aed 55%, #db2777 100%)", stops: ["#4f46e5", "#7c3aed", "#db2777"] as [string, string, string] },
  { id: "slate", label: "Ink", css: "linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #312e81 100%)", stops: ["#0f172a", "#1e293b", "#312e81"] as [string, string, string] },
  { id: "mint", label: "Calm", css: "linear-gradient(135deg, #ecfeff 0%, #eff6ff 55%, #f5f3ff 100%)", stops: ["#ecfeff", "#eff6ff", "#f5f3ff"] as [string, string, string] },
];

interface PosterStudioProps {
  brandName: string;
  brandKit?: BrandKit;
  initialHeadline?: string;
  onAttachRenderedPoster: (asset: MediaAsset) => void;
}

export function PosterStudio({
  brandName,
  brandKit,
  initialHeadline,
  onAttachRenderedPoster,
}: PosterStudioProps) {
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<PosterPreset>(POSTER_PRESETS[0]!);
  const [theme, setTheme] = useState(BG_THEMES[0]!);
  const [layers, setLayers] = useState<PosterLayer[]>([
    {
      id: "layer-brand",
      kind: "badge",
      text: brandName,
      x: 50,
      y: 14,
      fontSize: 28,
      color: "#ffffff",
      bgColor: brandKit?.primaryColor || "#5b46e8",
      locked: false,
    },
    {
      id: "layer-headline",
      kind: "text",
      text: initialHeadline || "Weekend checkup slots open",
      x: 50,
      y: 44,
      fontSize: 72,
      color: "#141926",
      locked: false,
    },
    {
      id: "layer-cta",
      kind: "text",
      text:
        brandKit?.autoStampFooter && brandKit.footerText
          ? `${brandKit.footerText} · ${brandKit.phoneOrWhatsapp}`
          : "Send a DM or comment CHECKUP for timings",
      x: 50,
      y: 84,
      fontSize: 28,
      color: brandKit?.primaryColor || "#4338ca",
      locked: false,
    },
  ]);
  const [history, setHistory] = useState<PosterLayer[][]>([]);
  const [future, setFuture] = useState<PosterLayer[][]>([]);
  const [selectedId, setSelectedId] = useState<string>("layer-headline");
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const selectedLayer = layers.find((l) => l.id === selectedId) ?? null;

  function commitLayers(next: PosterLayer[]) {
    setHistory((h) => [...h.slice(-19), layers]);
    setFuture([]);
    setLayers(next);
  }

  function handleUndo() {
    if (history.length === 0) return;
    const prev = history[history.length - 1]!;
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [layers, ...f]);
    setLayers(prev);
  }

  function handleRedo() {
    if (future.length === 0) return;
    const next = future[0]!;
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, layers]);
    setLayers(next);
  }

  function addLayer(kind: PosterLayer["kind"]) {
    const id = `layer-${Date.now()}`;
    const darkBg = theme.id === "aispace" || theme.id === "slate";
    const layer: PosterLayer =
      kind === "badge"
        ? {
            id,
            kind: "badge",
            text: "New badge",
            x: 50,
            y: 26,
            fontSize: 28,
            color: "#ffffff",
            bgColor: "#e1268c",
            locked: false,
          }
        : kind === "shape"
          ? {
              id,
              kind: "shape",
              text: "",
              x: 50,
              y: 50,
              fontSize: 240,
              color: darkBg ? "rgba(255,255,255,0.16)" : "rgba(91,70,232,0.12)",
              locked: false,
            }
          : {
              id,
              kind: "text",
              text: "Editable text",
              x: 50,
              y: 60,
              fontSize: 48,
              color: darkBg ? "#ffffff" : "#141926",
              locked: false,
            };
    commitLayers([...layers, layer]);
    setSelectedId(id);
  }

  function updateSelected(patch: Partial<PosterLayer>) {
    if (!selectedId) return;
    commitLayers(layers.map((l) => (l.id === selectedId ? { ...l, ...patch } : l)));
  }

  function moveLayerOrder(id: string, dir: -1 | 1) {
    const idx = layers.findIndex((l) => l.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= layers.length) return;
    const copy = [...layers];
    const [item] = copy.splice(idx, 1);
    if (!item) return;
    copy.splice(target, 0, item);
    commitLayers(copy);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingId || !canvasBoxRef.current) return;
    const rect = canvasBoxRef.current.getBoundingClientRect();
    const x = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(8, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100));
    setLayers((prev) =>
      prev.map((l) => (l.id === draggingId && !l.locked ? { ...l, x, y } : l))
    );
  }

  function renderToPngDataUrl(): string {
    const canvas = document.createElement("canvas");
    canvas.width = preset.width;
    canvas.height = preset.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    const grad = ctx.createLinearGradient(0, 0, preset.width, preset.height);
    grad.addColorStop(0, theme.stops[0]);
    grad.addColorStop(0.55, theme.stops[1]);
    grad.addColorStop(1, theme.stops[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, preset.width, preset.height);

    const scale = preset.width / 1080;

    for (const layer of layers) {
      const cx = (layer.x / 100) * preset.width;
      const cy = (layer.y / 100) * preset.height;

      if (layer.kind === "shape") {
        const size = layer.fontSize * scale;
        ctx.fillStyle = layer.color;
        ctx.beginPath();
        ctx.roundRect(cx - size / 2, cy - size / 2, size, size, 32 * scale);
        ctx.fill();
        continue;
      }

      const px = Math.round(layer.fontSize * scale);
      ctx.font = `600 ${px}px "Plus Jakarta Sans", Inter, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      if (layer.kind === "badge") {
        const textW = ctx.measureText(layer.text).width;
        const padX = 28 * scale;
        const boxH = px + 26 * scale;
        ctx.fillStyle = layer.bgColor || "#5b46e8";
        ctx.beginPath();
        ctx.roundRect(cx - (textW + padX * 2) / 2, cy - boxH / 2, textW + padX * 2, boxH, boxH / 2);
        ctx.fill();
      }

      ctx.fillStyle = layer.color;
      ctx.fillText(layer.text, cx, cy, preset.width * 0.86);
    }

    return canvas.toDataURL("image/png");
  }

  function handleDownloadPng() {
    const url = renderToPngDataUrl();
    if (!url) return;
    const link = document.createElement("a");
    link.download = `poster-${preset.width}x${preset.height}.png`;
    link.href = url;
    link.click();
  }

  function handleAttachToPost() {
    const url = renderToPngDataUrl();
    if (!url) return;
    const approxBytes = Math.round((url.length * 3) / 4);
    onAttachRenderedPoster({
      id: `poster-${Date.now()}`,
      name: `poster-${preset.width}x${preset.height}.png`,
      kind: "image",
      mimeType: "image/png",
      sizeBytes: approxBytes,
      width: preset.width,
      height: preset.height,
      aspectRatio: `${preset.width}:${preset.height}`,
      checksumShort: Math.random().toString(16).slice(2, 10),
      folder: "Posters",
      tags: ["poster-studio", preset.id],
      previewUrl: url,
      uploadedAt: new Date().toISOString().slice(0, 10),
      isLocalUpload: true,
      usageCount: 0,
    });
  }

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            id="poster-preset"
            name="posterPreset"
            aria-label="Poster size preset"
            value={preset.id}
            onChange={(e) => {
              const found = POSTER_PRESETS.find((p) => p.id === e.target.value);
              if (found) setPreset(found);
            }}
            className="h-9 rounded-xl border border-black/[0.08] bg-white px-3 text-[12.5px] font-medium text-[var(--text-primary)] outline-none"
          >
            {POSTER_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} ({p.width}×{p.height})
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-black/[0.08] bg-white/80 p-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] disabled:opacity-35 hover:bg-black/5"
              aria-label="Undo"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] disabled:opacity-35 hover:bg-black/5"
              aria-label="Redo"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-black/[0.1] bg-white px-3.5 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export PNG</span>
          </button>
          <button
            type="button"
            onClick={handleAttachToPost}
            className="brand-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Use in post</span>
          </button>
        </div>
      </div>

      {/* 3-Column Editor */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[240px_1fr_256px]">
        {/* Left: Tools & Layers */}
        <div className="glass-card space-y-4 rounded-2xl p-4">
          <div>
            <div className="mb-2 text-[12px] font-semibold text-[var(--text-primary)]">Add layer</div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => addLayer("text")}
                className="flex flex-col items-center gap-1 rounded-xl border border-black/[0.08] bg-white/85 py-2.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-indigo)]/40 hover:text-[var(--text-primary)]"
              >
                <Type className="h-4 w-4" />
                <span>Text</span>
              </button>
              <button
                type="button"
                onClick={() => addLayer("badge")}
                className="flex flex-col items-center gap-1 rounded-xl border border-black/[0.08] bg-white/85 py-2.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-indigo)]/40 hover:text-[var(--text-primary)]"
              >
                <Plus className="h-4 w-4" />
                <span>Badge</span>
              </button>
              <button
                type="button"
                onClick={() => addLayer("shape")}
                className="flex flex-col items-center gap-1 rounded-xl border border-black/[0.08] bg-white/85 py-2.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-indigo)]/40 hover:text-[var(--text-primary)]"
              >
                <Square className="h-4 w-4" />
                <span>Shape</span>
              </button>
            </div>
          </div>

          <div>
            <div className="mb-2 text-[12px] font-semibold text-[var(--text-primary)]">Background</div>
            <div className="grid grid-cols-2 gap-1.5">
              {BG_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[11px] font-medium ${
                    theme.id === t.id
                      ? "border-[var(--accent-indigo)] bg-indigo-50/70 text-[var(--text-primary)]"
                      : "border-black/[0.07] bg-white/75 text-[var(--text-secondary)]"
                  }`}
                >
                  <span
                    className="h-4 w-4 shrink-0 rounded-full border border-black/10"
                    style={{ background: t.css }}
                  />
                  <span className="truncate">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 text-[12px] font-semibold text-[var(--text-primary)]">Layers</div>
            <div className="space-y-1.5">
              {[...layers].reverse().map((layer) => (
                <div
                  key={layer.id}
                  className={`flex items-center justify-between gap-1 rounded-lg border px-2 py-1.5 text-[11.5px] ${
                    selectedId === layer.id
                      ? "border-[var(--accent-indigo)] bg-indigo-50/70"
                      : "border-black/[0.06] bg-white/75"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(layer.id)}
                    className="min-w-0 flex-1 truncate text-left font-medium text-[var(--text-primary)]"
                  >
                    {layer.text || `Shape (${layer.id.slice(-4)})`}
                  </button>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => moveLayerOrder(layer.id, 1)}
                      className="rounded p-0.5 text-[var(--text-muted)] hover:bg-black/5"
                      aria-label="Bring forward"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveLayerOrder(layer.id, -1)}
                      className="rounded p-0.5 text-[var(--text-muted)] hover:bg-black/5"
                      aria-label="Send backward"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        commitLayers(
                          layers.map((l) => (l.id === layer.id ? { ...l, locked: !l.locked } : l))
                        )
                      }
                      className="rounded p-0.5 text-[var(--text-muted)] hover:bg-black/5"
                      aria-label="Toggle lock"
                    >
                      {layer.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        commitLayers(layers.filter((l) => l.id !== layer.id));
                        if (selectedId === layer.id) setSelectedId("");
                      }}
                      className="rounded p-0.5 text-red-500 hover:bg-red-50"
                      aria-label="Delete layer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Center: Interactive Draggable Canvas */}
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl p-6">
          <div
            ref={canvasBoxRef}
            onPointerMove={handlePointerMove}
            onPointerUp={() => setDraggingId(null)}
            onPointerLeave={() => setDraggingId(null)}
            className="relative w-full max-w-[400px] overflow-hidden rounded-2xl border border-black/[0.08] shadow-lg select-none"
            style={{
              aspectRatio: `${preset.width} / ${preset.height}`,
              background: theme.css,
            }}
          >
            {layers.map((layer) => {
              const isSelected = selectedId === layer.id;
              return (
                <div
                  key={layer.id}
                  onPointerDown={() => {
                    setSelectedId(layer.id);
                    if (!layer.locked) setDraggingId(layer.id);
                  }}
                  style={{
                    left: `${layer.x}%`,
                    top: `${layer.y}%`,
                    transform: "translate(-50%, -50%)",
                    color: layer.color,
                    backgroundColor: layer.kind === "badge" ? layer.bgColor : layer.kind === "shape" ? layer.color : undefined,
                    fontSize: layer.kind === "shape" ? undefined : `${Math.max(11, Math.round(layer.fontSize * 0.36))}px`,
                    width: layer.kind === "shape" ? `${Math.round(layer.fontSize * 0.36)}px` : undefined,
                    height: layer.kind === "shape" ? `${Math.round(layer.fontSize * 0.36)}px` : undefined,
                  }}
                  className={`absolute text-center font-semibold leading-tight transition-shadow ${
                    layer.locked ? "cursor-default" : "cursor-move"
                  } ${layer.kind === "text" ? "w-[86%]" : ""} ${
                    layer.kind === "badge" ? "whitespace-nowrap rounded-full px-3.5 py-1.5" : ""
                  } ${
                    layer.kind === "shape" ? "rounded-2xl" : ""
                  } ${isSelected ? "ring-2 ring-[var(--accent-indigo)] ring-offset-2 ring-offset-transparent" : ""}`}
                >
                  {layer.text}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[11.5px] text-[var(--text-muted)]">
            Drag any unlocked layer directly on the canvas. Exports crisp {preset.width}×{preset.height} PNG.
          </p>
        </div>

        {/* Right: Layer Properties */}
        <div className="glass-card rounded-2xl p-4">
          <div className="mb-3 text-[12px] font-semibold text-[var(--text-primary)]">Properties</div>
          {selectedLayer ? (
            <div className="space-y-3 text-[12px]">
              {selectedLayer.kind !== "shape" && (
                <div>
                  <label
                    htmlFor="poster-layer-text"
                    className="mb-1 block font-medium text-[var(--text-secondary)]"
                  >
                    Text
                  </label>
                  <textarea
                    id="poster-layer-text"
                    name="layerText"
                    rows={3}
                    value={selectedLayer.text}
                    onChange={(e) => updateSelected({ text: e.target.value })}
                    className="w-full rounded-xl border border-black/[0.08] bg-white p-2.5 text-[12.5px] outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="poster-layer-size"
                  className="mb-1 flex justify-between font-medium text-[var(--text-secondary)]"
                >
                  <span>{selectedLayer.kind === "shape" ? "Size" : "Font size"}</span>
                  <span className="font-mono tabular-nums">{selectedLayer.fontSize}</span>
                </label>
                <input
                  id="poster-layer-size"
                  name="layerSize"
                  type="range"
                  min={selectedLayer.kind === "shape" ? 80 : 18}
                  max={selectedLayer.kind === "shape" ? 500 : 120}
                  value={selectedLayer.fontSize}
                  onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })}
                  className="w-full accent-[var(--accent-indigo)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="poster-layer-color"
                    className="mb-1 block font-medium text-[var(--text-secondary)]"
                  >
                    {selectedLayer.kind === "shape" ? "Fill" : "Text color"}
                  </label>
                  <input
                    id="poster-layer-color"
                    name="layerColor"
                    type="color"
                    value={selectedLayer.color.startsWith("#") ? selectedLayer.color : "#5b46e8"}
                    onChange={(e) => updateSelected({ color: e.target.value })}
                    className="h-9 w-full cursor-pointer rounded-lg border border-black/[0.08] bg-white p-1"
                  />
                </div>
                {selectedLayer.kind === "badge" && (
                  <div>
                    <label
                      htmlFor="poster-layer-bg"
                      className="mb-1 block font-medium text-[var(--text-secondary)]"
                    >
                      Badge bg
                    </label>
                    <input
                      id="poster-layer-bg"
                      name="layerBg"
                      type="color"
                      value={selectedLayer.bgColor || "#5b46e8"}
                      onChange={(e) => updateSelected({ bgColor: e.target.value })}
                      className="h-9 w-full cursor-pointer rounded-lg border border-black/[0.08] bg-white p-1"
                    />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-[12px] text-[var(--text-muted)]">Select a layer on the canvas to edit.</p>
          )}
        </div>
      </div>
    </div>
  );
}
