"use client";

import { useMemo, useState } from "react";
import { Download, Sparkles } from "lucide-react";

type PlacementId =
  | "ig_fb_4_5"
  | "square_1_1"
  | "story_9_16"
  | "fb_link"
  | "google_business";

type DesignMode = "full_ad" | "photo_words";

type LookId =
  | "studio_picks"
  | "handwritten_notes"
  | "shop_chalkboard"
  | "illustrated_poster"
  | "real_photo"
  | "offer_announcement";

interface PlacementSpec {
  id: PlacementId;
  label: string;
  aspectClass: string;
  width: number;
  height: number;
}

interface LookSpec {
  id: LookId;
  title: string;
  description: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  border: string;
}

interface CopyOption {
  id: string;
  headline: string;
  supporting: string;
  cta: string;
  shortLines: string;
}

const POSTER_LANGUAGES = [
  "English",
  "Hindi",
  "Telugu",
  "Tamil",
  "Kannada",
  "Malayalam",
  "Marathi",
  "Gujarati",
  "Bengali",
  "Punjabi",
  "Odia",
  "Hinglish (Hindi in Latin letters)",
] as const;

const PLACEMENTS: PlacementSpec[] = [
  { id: "ig_fb_4_5", label: "Instagram or Facebook post (4:5)", aspectClass: "aspect-[4/5]", width: 1080, height: 1350 },
  { id: "square_1_1", label: "Square post (1:1)", aspectClass: "aspect-square", width: 1080, height: 1080 },
  { id: "story_9_16", label: "Story or Reel (9:16)", aspectClass: "aspect-[9/16]", width: 1080, height: 1920 },
  { id: "fb_link", label: "Facebook link-size post", aspectClass: "aspect-[1.91/1]", width: 1200, height: 628 },
  { id: "google_business", label: "Google Business post", aspectClass: "aspect-[4/3]", width: 1200, height: 900 },
];

const LOOKS: LookSpec[] = [
  {
    id: "studio_picks",
    title: "Studio picks",
    description: "The look that suits your business and your words.",
    surface: "#f8fafc",
    ink: "#0f172a",
    muted: "#475569",
    accent: "#2563eb",
    accentInk: "#ffffff",
    border: "#cbd5e1",
  },
  {
    id: "handwritten_notes",
    title: "Handwritten notes",
    description: "A list on notebook paper, a sticky note and tape on your work table.",
    surface: "#fefce8",
    ink: "#1c1917",
    muted: "#57534e",
    accent: "#ca8a04",
    accentInk: "#ffffff",
    border: "#fde68a",
  },
  {
    id: "shop_chalkboard",
    title: "Shop chalkboard",
    description: "Your words chalked on a board at your counter.",
    surface: "#18181b",
    ink: "#f4f4f5",
    muted: "#a1a1aa",
    accent: "#f59e0b",
    accentInk: "#18181b",
    border: "#3f3f46",
  },
  {
    id: "illustrated_poster",
    title: "Illustrated poster",
    description: "A bold hand-painted film-poster style with a person from your trade.",
    surface: "#fff7ed",
    ink: "#431407",
    muted: "#9a3412",
    accent: "#ea580c",
    accentInk: "#ffffff",
    border: "#fed7aa",
  },
  {
    id: "real_photo",
    title: "Real photo, big headline",
    description: "A true-to-life photo of your trade with a large clear headline.",
    surface: "#0f172a",
    ink: "#f8fafc",
    muted: "#cbd5e1",
    accent: "#38bdf8",
    accentInk: "#0f172a",
    border: "#334155",
  },
  {
    id: "offer_announcement",
    title: "Offer announcement",
    description: "A bright festive design built around your offer.",
    surface: "#eff6ff",
    ink: "#1e3a8a",
    muted: "#1d4ed8",
    accent: "#2563eb",
    accentInk: "#ffffff",
    border: "#bfdbfe",
  },
];

function buildLocalOptions(prompt: string, offer: string): CopyOption[] {
  const clean = prompt.trim() || "Fresh sweets made every morning, home delivery in Hyderabad";
  const firstClause = clean.split(/[,.]/)[0]?.trim() || clean.slice(0, 42);
  const shortHeadline = firstClause.length > 42 ? `${firstClause.slice(0, 39)}...` : firstClause;
  const offerLine = offer.trim();

  return [
    {
      id: "opt-1",
      headline: shortHeadline,
      supporting: offerLine || "Ask us on WhatsApp or DM for today's availability.",
      cta: "Order now",
      shortLines: "Price?\nIs it in stock?\nIs COD available?",
    },
    {
      id: "opt-2",
      headline: offerLine ? `${offerLine} — Today` : `Ready now: ${shortHeadline}`,
      supporting: clean,
      cta: "Message us",
      shortLines: "Same-day response\nDirect WhatsApp booking\nTransparent pricing",
    },
    {
      id: "opt-3",
      headline: `Why customers choose us`,
      supporting: shortHeadline,
      cta: "Book now",
      shortLines: offerLine ? `${offerLine}\nLimited slots today\nReply to reserve` : "Quick replies\nVerified details\nEasy pickup or delivery",
    },
  ];
}

export function StudioView() {
  const [promote, setPromote] = useState("");
  const [offer, setOffer] = useState("");
  const [language, setLanguage] = useState<string>("English");
  const [options, setOptions] = useState<CopyOption[]>([]);
  const [draftNote, setDraftNote] = useState<string | null>(null);

  const [headline, setHeadline] = useState("");
  const [supporting, setSupporting] = useState("");
  const [cta, setCta] = useState("");
  const [shortLines, setShortLines] = useState("");

  const [designMode, setDesignMode] = useState<DesignMode>("full_ad");
  const [lookId, setLookId] = useState<LookId>("studio_picks");
  const [placementId, setPlacementId] = useState<PlacementId>("ig_fb_4_5");
  const [rendered, setRendered] = useState(false);

  const placement = useMemo(
    () => PLACEMENTS.find((p) => p.id === placementId) ?? PLACEMENTS[0],
    [placementId]
  );
  const look = useMemo(
    () => LOOKS.find((l) => l.id === lookId) ?? LOOKS[0],
    [lookId]
  );
  const parsedLines = useMemo(
    () =>
      shortLines
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 6),
    [shortLines]
  );

  function handleWriteOptions() {
    setOptions(buildLocalOptions(promote, offer));
    setDraftNote(
      language === "English"
        ? "Created 3 starter drafts locally. Pick one to fill Step 2."
        : `Created 3 starter drafts locally. Edit Step 2 directly to type your exact ${language} text.`
    );
  }

  function handleApplyOption(opt: CopyOption) {
    setHeadline(opt.headline);
    setSupporting(opt.supporting);
    setCta(opt.cta);
    setShortLines(opt.shortLines);
    setRendered(true);
  }

  function handleMakeAd() {
    if (!headline.trim() && promote.trim()) {
      setHeadline(promote.trim().slice(0, 48));
    }
    setRendered(true);
  }

  function handleDownloadPng() {
    const canvas = document.createElement("canvas");
    canvas.width = placement.width;
    canvas.height = placement.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background
    ctx.fillStyle = look.surface;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const pad = Math.round(canvas.width * 0.08);
    ctx.strokeStyle = look.border;
    ctx.lineWidth = 4;
    ctx.strokeRect(pad / 2, pad / 2, canvas.width - pad, canvas.height - pad);

    let y = Math.round(canvas.height * 0.16);

    // Offer badge
    if (offer.trim()) {
      ctx.fillStyle = look.accent;
      const badgeText = offer.trim().slice(0, 38);
      ctx.font = `600 ${Math.round(canvas.width * 0.032)}px "Plus Jakarta Sans", sans-serif`;
      const bw = Math.min(ctx.measureText(badgeText).width + 48, canvas.width - pad * 2);
      const bh = Math.round(canvas.width * 0.068);
      ctx.beginPath();
      ctx.roundRect(pad, y, bw, bh, 12);
      ctx.fill();
      ctx.fillStyle = look.accentInk;
      ctx.fillText(badgeText, pad + 24, y + bh * 0.66);
      y += bh + Math.round(canvas.height * 0.05);
    }

    // Headline
    ctx.fillStyle = look.ink;
    const headSize = Math.round(canvas.width * 0.068);
    ctx.font = `600 ${headSize}px "Plus Jakarta Sans", sans-serif`;
    const words = (headline.trim() || "Your headline").split(" ");
    let line = "";
    const maxW = canvas.width - pad * 2;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, pad, y);
        y += headSize * 1.18;
        line = word;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, pad, y);
      y += headSize * 1.25;
    }

    // Supporting line
    if (supporting.trim()) {
      ctx.fillStyle = look.muted;
      const subSize = Math.round(canvas.width * 0.034);
      ctx.font = `400 ${subSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(supporting.trim().slice(0, 80), pad, y);
      y += subSize * 2;
    }

    // Short lines
    if (parsedLines.length > 0) {
      const itemSize = Math.round(canvas.width * 0.03);
      ctx.font = `500 ${itemSize}px "Plus Jakarta Sans", sans-serif`;
      for (const item of parsedLines) {
        ctx.fillStyle = look.ink;
        ctx.fillText(`• ${item}`, pad, y);
        y += itemSize * 1.6;
      }
    }

    // CTA Button
    if (cta.trim()) {
      const bh = Math.round(canvas.width * 0.082);
      const by = canvas.height - pad - bh;
      ctx.fillStyle = look.accent;
      ctx.font = `600 ${Math.round(canvas.width * 0.034)}px "Plus Jakarta Sans", sans-serif`;
      const bw = Math.min(ctx.measureText(cta.trim()).width + 72, maxW);
      ctx.beginPath();
      ctx.roundRect(pad, by, bw, bh, 14);
      ctx.fill();
      ctx.fillStyle = look.accentInk;
      ctx.fillText(cta.trim(), pad + 36, by + bh * 0.64);
    }

    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `social-studio-${placement.id}.png`;
    a.click();
  }

  const showPreviewCard = rendered && (headline.trim().length > 0 || promote.trim().length > 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
          Studio
        </h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Make a picture for a post, a story, a Reel or an ad. Your words, your logo, the right size for where it will be seen.
        </p>
      </div>

      {/* 2-Column Split */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left: 3 Steps */}
        <div className="space-y-4">
          {/* Step 1 */}
          <section className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white tabular-nums">
                1
              </span>
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  What is it for?
                </h3>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  Say it the way you would to a friend. We will write three options, in your customers&apos; language, for you to choose from.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="studio-promote"
                  className="mb-1.5 block text-[12px] font-medium text-[var(--text-primary)]"
                >
                  What do you want to promote?
                </label>
                <textarea
                  id="studio-promote"
                  name="studioPromote"
                  rows={2}
                  value={promote}
                  onChange={(e) => setPromote(e.target.value)}
                  placeholder="Fresh sweets made every morning, home delivery in Hyderabad"
                  className="w-full rounded-lg border border-black/[0.1] bg-white p-3 text-[13px] text-slate-900 placeholder:text-[var(--text-muted)] outline-none focus:border-[#2563eb]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="studio-offer"
                    className="mb-1.5 block text-[12px] font-medium text-[var(--text-primary)]"
                  >
                    Offer <span className="font-normal text-[var(--text-muted)]">(optional)</span>
                  </label>
                  <input
                    id="studio-offer"
                    name="studioOffer"
                    value={offer}
                    onChange={(e) => setOffer(e.target.value)}
                    placeholder="10% off on orders above 2 kg"
                    className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] text-slate-900 placeholder:text-[var(--text-muted)] outline-none focus:border-[#2563eb]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="studio-language"
                    className="mb-1.5 block text-[12px] font-medium text-[var(--text-primary)]"
                  >
                    Language on the poster
                  </label>
                  <select
                    id="studio-language"
                    name="studioLanguage"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[#2563eb]"
                  >
                    {POSTER_LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleWriteOptions}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
                >
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Write three options</span>
                </button>
                <span className="text-[12px] text-[var(--text-muted)]">
                  Free. Or skip this and write your own in step 2.
                </span>
              </div>

              {draftNote && (
                <p className="text-[11.5px] font-medium text-blue-700">{draftNote}</p>
              )}

              {options.length > 0 && (
                <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
                  {options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleApplyOption(opt)}
                      className="rounded-lg border border-black/[0.08] bg-slate-50/70 p-3 text-left transition-colors hover:border-[#2563eb] hover:bg-blue-50/40"
                    >
                      <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                        {opt.headline}
                      </div>
                      <div className="mt-1 line-clamp-2 text-[11.5px] text-[var(--text-muted)]">
                        {opt.supporting}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Step 2 */}
          <section className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white tabular-nums">
                2
              </span>
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">The words</h3>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  Exactly as you type them. Nothing is rewritten.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="studio-headline"
                  className="mb-1.5 block text-[12px] font-medium text-[var(--text-primary)]"
                >
                  Headline
                </label>
                <input
                  id="studio-headline"
                  name="studioHeadline"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Fresh sweets, every morning"
                  className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] text-slate-900 placeholder:text-[var(--text-muted)] outline-none focus:border-[#2563eb]"
                />
              </div>

              <div>
                <label
                  htmlFor="studio-supporting"
                  className="mb-1.5 block text-[12px] font-medium text-[var(--text-primary)]"
                >
                  One supporting line{" "}
                  <span className="font-normal text-[var(--text-muted)]">(optional)</span>
                </label>
                <input
                  id="studio-supporting"
                  name="studioSupporting"
                  value={supporting}
                  onChange={(e) => setSupporting(e.target.value)}
                  className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[#2563eb]"
                />
              </div>

              <div>
                <label
                  htmlFor="studio-cta"
                  className="mb-1.5 block text-[12px] font-medium text-[var(--text-primary)]"
                >
                  Button <span className="font-normal text-[var(--text-muted)]">(optional)</span>
                </label>
                <input
                  id="studio-cta"
                  name="studioCta"
                  value={cta}
                  onChange={(e) => setCta(e.target.value)}
                  placeholder="Order now"
                  className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] text-slate-900 placeholder:text-[var(--text-muted)] outline-none focus:border-[#2563eb]"
                />
              </div>

              <div>
                <label
                  htmlFor="studio-shortlines"
                  className="mb-1.5 block text-[12px] font-medium text-[var(--text-primary)]"
                >
                  Short lines{" "}
                  <span className="font-normal text-[var(--text-muted)]">(optional)</span>
                </label>
                <textarea
                  id="studio-shortlines"
                  name="studioShortLines"
                  rows={3}
                  value={shortLines}
                  onChange={(e) => setShortLines(e.target.value)}
                  placeholder={"Price?\nIs it in stock?\nIs COD available?"}
                  className="w-full rounded-lg border border-black/[0.1] bg-white p-3 text-[13px] text-slate-900 placeholder:text-[var(--text-muted)] outline-none focus:border-[#2563eb]"
                />
                <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">
                  One per line, up to six: what customers keep asking, a price list or a to-do list. Drawn as bubbles or a list.
                </p>
              </div>
            </div>
          </section>

          {/* Step 3 */}
          <section className="rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white tabular-nums">
                3
              </span>
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">The look</h3>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                  Made for the shape of the placement you are looking at.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              {/* Design mode cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    id: "full_ad" as const,
                    title: "Full ad design",
                    desc: "Studio draws the whole ad in a look you pick, your words in it.",
                  },
                  {
                    id: "photo_words" as const,
                    title: "Photo and words",
                    desc: "Your photo or a made picture, with your words added. Free to adjust and resize.",
                  },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setDesignMode(mode.id)}
                    className={`rounded-xl border p-3.5 text-left transition-colors ${
                      designMode === mode.id
                        ? "border-slate-900 bg-slate-50/70"
                        : "border-black/[0.08] bg-white hover:border-black/[0.16]"
                    }`}
                  >
                    <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                      {mode.title}
                    </div>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--text-muted)]">
                      {mode.desc}
                    </p>
                  </button>
                ))}
              </div>

              {/* Pick a look */}
              <div className="space-y-2.5">
                <div className="text-[12px] font-medium text-[var(--text-primary)]">Pick a look</div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {LOOKS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLookId(item.id)}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        lookId === item.id
                          ? "border-slate-900 bg-slate-50/70"
                          : "border-black/[0.08] bg-white hover:border-black/[0.16]"
                      }`}
                    >
                      <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                        {item.title}
                      </div>
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-[var(--text-muted)]">
                        {item.description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Primary action */}
              <div className="flex flex-wrap items-center gap-2.5 border-t border-black/[0.06] pt-4">
                <button
                  type="button"
                  onClick={handleMakeAd}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#2563eb] px-5 text-[13px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
                >
                  <span>Make my ad</span>
                </button>
                {showPreviewCard && (
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-black/[0.1] bg-white px-4 text-[13px] font-medium text-slate-800 transition-colors hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Download PNG</span>
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Right Sticky Preview */}
        <aside className="space-y-3 lg:sticky lg:top-6">
          <div className="flex flex-wrap gap-1.5">
            {PLACEMENTS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPlacementId(item.id)}
                className={`rounded-full px-3 py-1.5 text-[11.5px] font-medium transition-colors ${
                  placementId === item.id
                    ? "bg-slate-900 text-white"
                    : "border border-black/[0.08] bg-white text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div
            className={`relative flex w-full flex-col justify-between overflow-hidden rounded-xl border p-6 transition-colors ${placement.aspectClass}`}
            style={
              showPreviewCard
                ? { backgroundColor: look.surface, borderColor: look.border, color: look.ink }
                : { backgroundColor: "#f1f5f9", borderColor: "rgba(15, 23, 42, 0.08)" }
            }
          >
            {!showPreviewCard ? (
              <p className="my-auto px-4 text-center text-[12.5px] leading-relaxed text-[var(--text-muted)]">
                Your ad appears here. Write a headline, pick a look and press Make my ad.
              </p>
            ) : (
              <>
                <div className="space-y-3">
                  {offer.trim() && (
                    <span
                      className="inline-block rounded-lg px-2.5 py-1 text-[11.5px] font-semibold"
                      style={{ backgroundColor: look.accent, color: look.accentInk }}
                    >
                      {offer.trim()}
                    </span>
                  )}
                  <h4
                    className="text-[24px] font-semibold leading-tight tracking-tight"
                    style={{ color: look.ink }}
                  >
                    {headline.trim() || promote.trim()}
                  </h4>
                  {supporting.trim() && (
                    <p className="text-[13px] leading-relaxed" style={{ color: look.muted }}>
                      {supporting.trim()}
                    </p>
                  )}
                  {parsedLines.length > 0 && (
                    <ul className="space-y-1.5 pt-2">
                      {parsedLines.map((line, i) => (
                        <li
                          key={`${line}-${i}`}
                          className="inline-flex mr-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium"
                          style={{ borderColor: look.border, color: look.ink }}
                        >
                          {line}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex items-end justify-between gap-3 pt-4">
                  {cta.trim() ? (
                    <span
                      className="inline-flex rounded-lg px-4 py-2 text-[12.5px] font-semibold"
                      style={{ backgroundColor: look.accent, color: look.accentInk }}
                    >
                      {cta.trim()}
                    </span>
                  ) : (
                    <span />
                  )}
                  <span className="font-mono text-[10px] opacity-60 tabular-nums">
                    {placement.width}×{placement.height}
                  </span>
                </div>
              </>
            )}
          </div>

          <p className="text-[11px] text-[var(--text-muted)]">
            Local layout preview ({designMode === "full_ad" ? "Full ad design" : "Photo and words"} · {language}).
          </p>
        </aside>
      </div>
    </div>
  );
}
