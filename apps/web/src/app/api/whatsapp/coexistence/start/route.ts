import { NextResponse } from "next/server";
import { verifyBearerIdToken } from "@/lib/firebase-admin";
import { getCoexistenceSignupConfig } from "@/lib/meta-coexistence";

/**
 * Returns the official Meta Embedded Signup URL configured for
 * WhatsApp Business App Coexistence (`whatsapp_business_app_onboarding`).
 */
export async function GET(request: Request) {
  const verified = await verifyBearerIdToken(request);
  if (!verified.ok) {
    return NextResponse.json({ error: verified.error }, { status: verified.status });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  const config = getCoexistenceSignupConfig(appUrl);

  return NextResponse.json({
    ...config,
    note: config.configured
      ? "Open embeddedSignupUrl to connect an existing WhatsApp Business App number without disconnecting the phone."
      : "Add META_APP_ID and WHATSAPP_EMBEDDED_SIGNUP_CONFIG_ID (from a Meta Tech Provider Embedded Signup configuration) in apps/web/.env.local.",
  });
}
