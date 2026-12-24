import { NextResponse } from "next/server";
import { z } from "zod";
import { validateMediaFile } from "@social/core";
import { verifyBearerIdToken } from "@/lib/firebase-admin";
import { createR2PresignedUpload, getR2ConfigStatus } from "@/lib/r2-storage";

const PresignRequestSchema = z.object({
  fileName: z.string().min(1).max(200),
  mimeType: z.string().min(1).max(100),
  sizeBytes: z.number().int().positive(),
  folder: z.enum(["media", "brand-kit", "references", "posters"]).default("media"),
});

/**
 * Generates a short-lived Cloudflare R2 presigned PUT URL strictly for authenticated users.
 * Enforces MIME type & size limits via @social/core and isolates object keys by tenant uid/org.
 */
export async function POST(request: Request) {
  const verified = await verifyBearerIdToken(request);
  if (!verified.ok) {
    return NextResponse.json({ error: verified.error }, { status: verified.status });
  }

  const r2Status = getR2ConfigStatus();
  if (!r2Status.configured) {
    return NextResponse.json(
      {
        status: "unconfigured",
        provider: "cloudflare_r2",
        missingKeys: r2Status.missingKeys,
        message:
          "Cloudflare R2 keys are not set yet. Paste R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME into apps/web/.env.local.",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = PresignRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { fileName, mimeType, sizeBytes, folder } = parsed.data;
  const check = validateMediaFile({ name: fileName, mimeType, sizeBytes });
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const claimOrgId =
    typeof verified.token.orgId === "string" && verified.token.orgId.trim()
      ? verified.token.orgId.trim()
      : `org_${verified.token.uid.slice(0, 12)}`;
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const objectKey = `organizations/${claimOrgId}/${folder}/${Date.now()}-${safeName}`;

  const signed = await createR2PresignedUpload({
    objectKey,
    contentType: mimeType,
    expiresInSeconds: 300,
  });

  return NextResponse.json({
    provider: "cloudflare_r2",
    expiresInSeconds: 300,
    ...signed,
  });
}
