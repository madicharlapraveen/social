import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export interface R2ConfigStatus {
  configured: boolean;
  missingKeys: string[];
}

export function getR2ConfigStatus(): R2ConfigStatus {
  const missingKeys: string[] = [];
  if (!process.env.R2_ACCOUNT_ID?.trim()) missingKeys.push("R2_ACCOUNT_ID");
  if (!process.env.R2_ACCESS_KEY_ID?.trim()) missingKeys.push("R2_ACCESS_KEY_ID");
  if (!process.env.R2_SECRET_ACCESS_KEY?.trim()) missingKeys.push("R2_SECRET_ACCESS_KEY");
  if (!process.env.R2_BUCKET_NAME?.trim()) missingKeys.push("R2_BUCKET_NAME");
  return {
    configured: missingKeys.length === 0,
    missingKeys,
  };
}

let cachedClient: S3Client | null = null;

export function getR2Client(): S3Client | null {
  const status = getR2ConfigStatus();
  if (!status.configured) return null;
  if (cachedClient) return cachedClient;

  const accountId = process.env.R2_ACCOUNT_ID!.trim();
  cachedClient = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!.trim(),
    },
  });
  return cachedClient;
}

/**
 * Generates a short-lived presigned PUT URL for direct browser-to-R2 uploads.
 * R2 secret credentials never leave the server.
 */
export async function createR2PresignedUpload(params: {
  objectKey: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<{ uploadUrl: string; publicUrl: string | null; objectKey: string }> {
  const client = getR2Client();
  if (!client) {
    throw new Error("Cloudflare R2 is not configured yet.");
  }

  const bucket = process.env.R2_BUCKET_NAME!.trim();
  const cmd = new PutObjectCommand({
    Bucket: bucket,
    Key: params.objectKey,
    ContentType: params.contentType,
  });

  const uploadUrl = await getSignedUrl(client, cmd, {
    expiresIn: params.expiresInSeconds ?? 300,
  });

  const basePublic = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, "");
  const publicUrl = basePublic ? `${basePublic}/${params.objectKey}` : null;

  return { uploadUrl, publicUrl, objectKey: params.objectKey };
}

export async function deleteR2Object(objectKey: string): Promise<void> {
  const client = getR2Client();
  if (!client) throw new Error("Cloudflare R2 is not configured yet.");
  await client.send(
    new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!.trim(),
      Key: objectKey,
    })
  );
}
