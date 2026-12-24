import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase-admin";

function parseSignedRequest(
  signedRequest: string,
  appSecret: string
): { user_id?: string } | null {
  const parts = signedRequest.split(".");
  if (parts.length !== 2) return null;
  const [encodedSig, payload] = parts as [string, string];

  const expectedSig = createHmac("sha256", appSecret).update(payload).digest();
  const actualSig = Buffer.from(encodedSig.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  if (actualSig.length !== expectedSig.length || !timingSafeEqual(actualSig, expectedSig)) {
    return null;
  }

  try {
    const decoded = Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString(
      "utf8"
    );
    return JSON.parse(decoded) as { user_id?: string };
  } catch {
    return null;
  }
}

/**
 * Meta Data Deletion Callback (required for Meta App Review & Live mode).
 * Verifies `signed_request` using META_APP_SECRET, logs a deletion receipt,
 * and returns Meta's `{ url, confirmation_code }` JSON response.
 */
export async function POST(request: Request) {
  const appSecret = process.env.META_APP_SECRET?.trim();
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000").replace(
    /\/$/,
    ""
  );

  if (!appSecret) {
    return NextResponse.json({ error: "META_APP_SECRET is not configured." }, { status: 503 });
  }

  const formData = await request.formData().catch(() => null);
  const signedRequest = formData?.get("signed_request")?.toString() ?? "";
  if (!signedRequest) {
    return NextResponse.json({ error: "Missing signed_request." }, { status: 400 });
  }

  const parsed = parseSignedRequest(signedRequest, appSecret);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid signed_request signature." }, { status: 401 });
  }

  const confirmationCode = `del_${randomUUID().slice(0, 12)}`;
  const db = getAdminFirestore();
  if (db) {
    await db.collection("metaDataDeletionRequests").doc(confirmationCode).set({
      confirmationCode,
      metaUserId: parsed.user_id ?? "unknown",
      status: "completed",
      requestedAt: new Date().toISOString(),
    });
  }

  return NextResponse.json({
    url: `${appUrl}/privacy?deletion_code=${confirmationCode}`,
    confirmation_code: confirmationCode,
  });
}
