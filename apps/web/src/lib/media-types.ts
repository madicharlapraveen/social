import type { MediaFolder, MediaKind } from "@social/core";

export interface MediaAsset {
  id: string;
  name: string;
  kind: MediaKind;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  durationSec?: number;
  aspectRatio?: string;
  checksumShort: string;
  folder: Exclude<MediaFolder, "All">;
  tags: string[];
  previewUrl: string;
  uploadedAt: string;
  isLocalUpload: boolean;
  /** Number of preview/scheduled posts currently referencing this asset */
  usageCount: number;
}

export const INITIAL_PREVIEW_MEDIA: MediaAsset[] = [
  {
    id: "media-aligner-cover",
    name: "aligner-faq-cover.webp",
    kind: "image",
    mimeType: "image/webp",
    sizeBytes: 418_240,
    width: 1080,
    height: 1350,
    aspectRatio: "4:5",
    checksumShort: "8f3c1a2e",
    folder: "Posters",
    tags: ["aligners", "reel-cover"],
    previewUrl: "",
    uploadedAt: "2026-12-19",
    isLocalUpload: false,
    usageCount: 1,
  },
  {
    id: "media-clinic-team",
    name: "clinic-team-spotlight.jpg",
    kind: "image",
    mimeType: "image/jpeg",
    sizeBytes: 1_240_000,
    width: 1200,
    height: 628,
    aspectRatio: "1.91:1",
    checksumShort: "b412e90a",
    folder: "Posters",
    tags: ["team", "linkedin"],
    previewUrl: "",
    uploadedAt: "2026-12-18",
    isLocalUpload: false,
    usageCount: 1,
  },
  {
    id: "media-logo-aurora",
    name: "aurora-brand-mark.png",
    kind: "image",
    mimeType: "image/png",
    sizeBytes: 64_500,
    width: 512,
    height: 512,
    aspectRatio: "1:1",
    checksumShort: "2c9d71b4",
    folder: "Brand Logos",
    tags: ["logo", "brand"],
    previewUrl: "",
    uploadedAt: "2026-12-15",
    isLocalUpload: false,
    usageCount: 0,
  },
];
