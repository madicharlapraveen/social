"use client";

import { useRef, useState } from "react";
import { Check, Image as ImageIcon, Plus, ShieldCheck, Trash2, Upload } from "lucide-react";
import type { BrandKit, ReferenceImage } from "@/lib/brand-kit-types";

interface BrandKitViewProps {
  brandName: string;
  brandKit: BrandKit;
  onUpdate: (next: BrandKit) => void;
}

export function BrandKitView({ brandName, brandKit, onUpdate }: BrandKitViewProps) {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const refInputRef = useRef<HTMLInputElement | null>(null);
  const [newFact, setNewFact] = useState("");
  const [newForbidden, setNewForbidden] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  function flashSaved() {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  }

  function handleLogoUpload(file: File | null) {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onUpdate({ ...brandKit, logoDataUrl: reader.result });
        flashSaved();
      }
    };
    reader.readAsDataURL(file);
  }

  function handleRefImagesUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") return;
        const item: ReferenceImage = {
          id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          previewUrl: reader.result,
          styleNote: "Style reference",
          uploadedAt: new Date().toISOString().slice(0, 10),
        };
        onUpdate({
          ...brandKit,
          referenceImages: [item, ...brandKit.referenceImages],
        });
        flashSaved();
      };
      reader.readAsDataURL(file);
    });
  }

  return (
    <div className="space-y-4">
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Brand Kit & Fixed Content — {brandName}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
            Store your logo, fixed footer, contact info, approved facts, and reference posters. Every generated poster auto-stamps these cleanly.
          </p>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11.5px] font-medium text-emerald-700">
            <Check className="h-3.5 w-3.5" />
            Updated
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Logo, Colors & Auto-Stamp */}
        <section className="glass-card space-y-4 rounded-2xl p-5">
          <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
            Logo, colors & auto-stamp
          </h3>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-black/[0.08] bg-white">
              {brandKit.logoDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={brandKit.logoDataUrl} alt="Brand logo" className="h-full w-full object-contain p-1.5" />
              ) : (
                <ImageIcon className="h-6 w-6 text-[var(--text-muted)]" />
              )}
            </div>
            <div className="space-y-2">
              <input
                ref={logoInputRef}
                id="brandkit-logo-upload"
                name="brandLogo"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  handleLogoUpload(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-black/[0.1] bg-white px-3.5 text-[12.5px] font-medium text-slate-800 hover:bg-slate-50"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{brandKit.logoDataUrl ? "Replace logo" : "Upload logo"}</span>
              </button>
              <p className="text-[11px] text-[var(--text-muted)]">PNG or SVG with transparent background works best.</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bk-primary" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                Primary color
              </label>
              <input
                id="bk-primary"
                name="primaryColor"
                type="color"
                value={brandKit.primaryColor}
                onChange={(e) => onUpdate({ ...brandKit, primaryColor: e.target.value })}
                className="h-10 w-full cursor-pointer rounded-xl border border-black/[0.08] bg-white p-1"
              />
            </div>
            <div>
              <label htmlFor="bk-secondary" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                Accent color
              </label>
              <input
                id="bk-secondary"
                name="secondaryColor"
                type="color"
                value={brandKit.secondaryColor}
                onChange={(e) => onUpdate({ ...brandKit, secondaryColor: e.target.value })}
                className="h-10 w-full cursor-pointer rounded-xl border border-black/[0.08] bg-white p-1"
              />
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-black/[0.06] bg-white/75 p-3">
            <label className="flex items-center justify-between text-[12.5px] text-slate-800">
              <span>Auto-stamp logo on new posters</span>
              <input
                id="bk-stamp-logo"
                name="autoStampLogo"
                type="checkbox"
                checked={brandKit.autoStampLogo}
                onChange={(e) => onUpdate({ ...brandKit, autoStampLogo: e.target.checked })}
                className="accent-[var(--accent-indigo)]"
              />
            </label>
            <label className="flex items-center justify-between text-[12.5px] text-slate-800">
              <span>Auto-stamp fixed footer on new posters</span>
              <input
                id="bk-stamp-footer"
                name="autoStampFooter"
                type="checkbox"
                checked={brandKit.autoStampFooter}
                onChange={(e) => onUpdate({ ...brandKit, autoStampFooter: e.target.checked })}
                className="accent-[var(--accent-indigo)]"
              />
            </label>
          </div>
        </section>

        {/* Fixed Footer & Contact Details */}
        <section className="glass-card space-y-3 rounded-2xl p-5">
          <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
            Regular fixed footer & contact details
          </h3>
          <div>
            <label htmlFor="bk-footer" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
              Footer text line
            </label>
            <input
              id="bk-footer"
              name="footerText"
              value={brandKit.footerText}
              onChange={(e) => onUpdate({ ...brandKit, footerText: e.target.value })}
              className="h-10 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="bk-phone" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                Phone / WhatsApp
              </label>
              <input
                id="bk-phone"
                name="phoneOrWhatsapp"
                value={brandKit.phoneOrWhatsapp}
                onChange={(e) => onUpdate({ ...brandKit, phoneOrWhatsapp: e.target.value })}
                className="h-10 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
              />
            </div>
            <div>
              <label htmlFor="bk-website" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                Website
              </label>
              <input
                id="bk-website"
                name="website"
                value={brandKit.website}
                onChange={(e) => onUpdate({ ...brandKit, website: e.target.value })}
                className="h-10 w-full rounded-xl border border-black/[0.08] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[var(--accent-indigo)]/60"
              />
            </div>
          </div>
          <div>
            <label htmlFor="bk-disclaimer" className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
              Mandatory disclaimer (optional)
            </label>
            <textarea
              id="bk-disclaimer"
              name="mandatoryDisclaimer"
              rows={2}
              value={brandKit.mandatoryDisclaimer}
              onChange={(e) => onUpdate({ ...brandKit, mandatoryDisclaimer: e.target.value })}
              className="w-full rounded-xl border border-black/[0.08] bg-white p-2.5 text-[12.5px] text-slate-900 outline-none"
            />
          </div>

          {/* Live footer preview bar */}
          <div
            className="rounded-xl px-4 py-2.5 text-center text-[11.5px] font-medium text-white"
            style={{ backgroundColor: brandKit.primaryColor }}
          >
            {brandKit.footerText} · {brandKit.phoneOrWhatsapp}
          </div>
        </section>
      </div>

      {/* Approved Facts & Forbidden Claims */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="glass-card rounded-2xl p-5">
          <div className="mb-2 flex items-center gap-2 text-[14px] font-semibold text-[var(--text-primary)]">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Approved business facts (AI may use these)</span>
          </div>
          <div className="flex gap-2">
            <input
              id="bk-new-fact"
              name="newFact"
              value={newFact}
              onChange={(e) => setNewFact(e.target.value)}
              placeholder="e.g., Free parking available behind the building"
              className="h-9 flex-1 rounded-xl border border-black/[0.08] bg-white px-3 text-[12.5px] text-slate-900 outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!newFact.trim()) return;
                onUpdate({ ...brandKit, approvedFacts: [...brandKit.approvedFacts, newFact.trim()] });
                setNewFact("");
                flashSaved();
              }}
              className="inline-flex h-9 items-center gap-1 rounded-xl bg-[var(--text-primary)] px-3 text-[12px] font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          <ul className="mt-3 space-y-1.5">
            {brandKit.approvedFacts.map((fact, idx) => (
              <li
                key={`${fact}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.05] bg-white/80 px-3 py-1.5 text-[12px] text-slate-700"
              >
                <span>{fact}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate({
                      ...brandKit,
                      approvedFacts: brandKit.approvedFacts.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-slate-400 hover:text-red-600"
                  aria-label="Remove fact"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="glass-card rounded-2xl p-5">
          <h3 className="mb-2 text-[14px] font-semibold text-[var(--text-primary)]">
            Forbidden words & claims (AI blocked)
          </h3>
          <div className="flex gap-2">
            <input
              id="bk-new-forbidden"
              name="newForbidden"
              value={newForbidden}
              onChange={(e) => setNewForbidden(e.target.value)}
              placeholder="e.g., guaranteed cure, #1 in India"
              className="h-9 flex-1 rounded-xl border border-black/[0.08] bg-white px-3 text-[12.5px] text-slate-900 outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!newForbidden.trim()) return;
                onUpdate({
                  ...brandKit,
                  forbiddenClaims: [...brandKit.forbiddenClaims, newForbidden.trim()],
                });
                setNewForbidden("");
                flashSaved();
              }}
              className="inline-flex h-9 items-center gap-1 rounded-xl bg-red-600 px-3 text-[12px] font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Block
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {brandKit.forbiddenClaims.map((term, idx) => (
              <span
                key={`${term}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11.5px] font-medium text-red-700"
              >
                <span>{term}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate({
                      ...brandKit,
                      forbiddenClaims: brandKit.forbiddenClaims.filter((_, i) => i !== idx),
                    })
                  }
                  aria-label={`Remove ${term}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* Reference / Inspiration Images */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
              Reference & inspiration posters
            </h3>
            <p className="text-[12px] text-[var(--text-muted)]">
              Upload posters and layouts you like so your team and AI prompts stay consistent with your visual style.
            </p>
          </div>
          <div>
            <input
              ref={refInputRef}
              id="brandkit-ref-upload"
              name="referenceImages"
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                handleRefImagesUpload(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => refInputRef.current?.click()}
              className="brand-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-[12.5px] font-medium text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload references</span>
            </button>
          </div>
        </div>

        {brandKit.referenceImages.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-black/[0.12] bg-white/40 py-8 text-center text-[12.5px] text-[var(--text-muted)]">
            No reference images uploaded yet. Add 3–10 favorite poster styles to guide daily creation.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {brandKit.referenceImages.map((img) => (
              <div key={img.id} className="group overflow-hidden rounded-xl border border-black/[0.07] bg-white">
                <div className="relative aspect-[3/4] bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.previewUrl} alt={img.name} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate({
                        ...brandKit,
                        referenceImages: brandKit.referenceImages.filter((r) => r.id !== img.id),
                      })
                    }
                    className="absolute right-2 top-2 rounded-lg bg-white/90 p-1 text-red-600 shadow-sm hover:bg-red-50"
                    aria-label={`Remove ${img.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="truncate px-2.5 py-1.5 text-[11px] font-medium text-slate-700">
                  {img.name}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
