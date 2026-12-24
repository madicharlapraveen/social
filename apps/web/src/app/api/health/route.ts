import { NextResponse } from "next/server";
import { getFirebaseClientConfigStatus } from "@social/db";
import { getFirebaseAdminStatus } from "@/lib/firebase-admin";
import { getR2ConfigStatus } from "@/lib/r2-storage";

export async function GET() {
  const firebaseClient = getFirebaseClientConfigStatus(process.env);
  const firebaseAdmin = getFirebaseAdminStatus();
  const r2 = getR2ConfigStatus();
  const metaConfigured = Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);

  return NextResponse.json({
    service: "social-by-aispace-web",
    status: "ok",
    appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    backend: {
      provider: "firebase",
      configured: firebaseClient.configured,
      adminConfigured: firebaseAdmin.configured,
      missingClientKeys: firebaseClient.missingKeys,
      missingAdminKeys: firebaseAdmin.missingKeys,
    },
    storage: {
      provider: "cloudflare_r2",
      configured: r2.configured,
      missingKeys: r2.missingKeys,
    },
    meta: {
      apiVersion: process.env.META_GRAPH_API_VERSION || "v27.0",
      configured: metaConfigured,
    },
    timestamp: new Date().toISOString(),
  });
}
