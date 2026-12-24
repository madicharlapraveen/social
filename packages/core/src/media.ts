import { z } from "zod";

export const ALLOWED_MEDIA_MIME_TYPES = {
  image: ["image/jpeg", "image/png", "image/webp"],
  video: ["video/mp4", "video/quicktime"],
  audio: ["audio/mpeg", "audio/wav", "audio/mp4"],
} as const;

export const MAX_FILE_SIZE_BYTES = {
  image: 25 * 1024 * 1024, // 25 MB
  video: 100 * 1024 * 1024, // 100 MB (matches storage.rules)
  audio: 30 * 1024 * 1024, // 30 MB
} as const;

export const PLATFORM_CAPTION_LIMITS = {
  Instagram: 2200,
  Facebook: 63206,
  LinkedIn: 3000,
  X: 280,
  YouTube: 5000,
} as const;

export type SupportedPlatformName = keyof typeof PLATFORM_CAPTION_LIMITS;

export interface ImageDimensionPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  ratio: string;
  note: string;
}

export const PLATFORM_IMAGE_PRESETS: Record<SupportedPlatformName, readonly ImageDimensionPreset[]> = {
  Instagram: [
    { id: "ig-3-4", label: "Feed portrait (2026)", width: 1080, height: 1440, ratio: "3/4", note: "New default portrait" },
    { id: "ig-4-5", label: "Feed vertical", width: 1080, height: 1350, ratio: "4/5", note: "Safe grid crop" },
    { id: "ig-1-1", label: "Square", width: 1080, height: 1080, ratio: "1/1", note: "Classic feed" },
    { id: "ig-9-16", label: "Reels / Story", width: 1080, height: 1920, ratio: "9/16", note: "Full vertical" },
  ],
  Facebook: [
    { id: "fb-4-5", label: "Feed portrait", width: 1080, height: 1350, ratio: "4/5", note: "Best mobile reach" },
    { id: "fb-3-4", label: "Tall portrait", width: 1080, height: 1440, ratio: "3/4", note: "Cross-posts with IG" },
    { id: "fb-1-1", label: "Square", width: 1080, height: 1080, ratio: "1/1", note: "Feed & carousel" },
    { id: "fb-191-1", label: "Landscape", width: 1080, height: 566, ratio: "1080/566", note: "Link share" },
  ],
  LinkedIn: [
    { id: "li-4-5", label: "Feed portrait", width: 1080, height: 1350, ratio: "4/5", note: "High mobile visibility" },
    { id: "li-1-1", label: "Square", width: 1200, height: 1200, ratio: "1/1", note: "Carousel / doc cover" },
    { id: "li-link", label: "Landscape / Link", width: 1200, height: 627, ratio: "1200/627", note: "Article share" },
  ],
  X: [
    { id: "x-16-9", label: "Timeline landscape", width: 1280, height: 720, ratio: "16/9", note: "Standard post" },
    { id: "x-1-1", label: "Square", width: 720, height: 720, ratio: "1/1", note: "Single / multi image" },
    { id: "x-9-16", label: "Vertical", width: 720, height: 1280, ratio: "9/16", note: "Mobile tall" },
  ],
  YouTube: [
    { id: "yt-thumb", label: "Video thumbnail", width: 1280, height: 720, ratio: "16/9", note: "Standard HD" },
    { id: "yt-short", label: "Shorts cover", width: 1080, height: 1920, ratio: "9/16", note: "Vertical Short" },
  ],
};

export type MediaKind = keyof typeof ALLOWED_MEDIA_MIME_TYPES;

export function classifyMediaMimeType(mimeType: string): MediaKind | null {
  const normalized = mimeType.toLowerCase().trim();
  if ((ALLOWED_MEDIA_MIME_TYPES.image as readonly string[]).includes(normalized)) return "image";
  if ((ALLOWED_MEDIA_MIME_TYPES.video as readonly string[]).includes(normalized)) return "video";
  if ((ALLOWED_MEDIA_MIME_TYPES.audio as readonly string[]).includes(normalized)) return "audio";
  return null;
}

export function validateMediaFile(input: {
  name: string;
  mimeType: string;
  sizeBytes: number;
}): { ok: true; kind: MediaKind } | { ok: false; error: string } {
  const kind = classifyMediaMimeType(input.mimeType);
  if (!kind) {
    return {
      ok: false,
      error: `Unsupported file type "${input.mimeType || "unknown"}". Allowed: JPG, PNG, WEBP, MP4, MOV, MP3, WAV.`,
    };
  }
  const maxBytes = MAX_FILE_SIZE_BYTES[kind];
  if (input.sizeBytes <= 0) {
    return { ok: false, error: `File "${input.name}" appears to be empty.` };
  }
  if (input.sizeBytes > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `File "${input.name}" exceeds the ${maxMb} MB limit for ${kind} uploads.`,
    };
  }
  return { ok: true, kind };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateCaptionForPlatform(
  platform: SupportedPlatformName,
  caption: string
): { valid: boolean; length: number; limit: number; remaining: number } {
  const limit = PLATFORM_CAPTION_LIMITS[platform];
  const length = caption.length;
  return {
    valid: length <= limit,
    length,
    limit,
    remaining: limit - length,
  };
}

export const MediaFolderSchema = z.enum([
  "All",
  "Reels & Video",
  "Posters",
  "Brand Logos",
  "Uploaded",
]);
export type MediaFolder = z.infer<typeof MediaFolderSchema>;

export const ComposerPostInputSchema = z.object({
  title: z.string().min(2, "Add a short title for this post").max(120),
  platforms: z
    .array(z.enum(["Instagram", "Facebook", "LinkedIn", "X", "YouTube"]))
    .min(1, "Select at least one platform"),
  sharedCaption: z.string().max(63206),
  platformCaptions: z.record(z.string()).optional(),
  altText: z.string().max(500).optional(),
  scheduledDay: z.string().min(1),
  scheduledTime: z.string().min(1),
  mediaIds: z.array(z.string()).default([]),
  intent: z.enum(["draft", "pending_approval"]),
});
export type ComposerPostInput = z.infer<typeof ComposerPostInputSchema>;
