import { NextResponse } from "next/server";
import { getAdminFirestore, verifyBearerIdToken } from "@/lib/firebase-admin";
import { isSuperadminToken } from "@/lib/superadmin-auth";
import {
  DEFAULT_SITE_SETTINGS,
  type SiteSettingsPayload,
  type TestimonialItem,
} from "@/lib/site-settings-shared";

export async function GET() {
  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json(DEFAULT_SITE_SETTINGS);
  }
  const snap = await db.collection("platformConfig").doc("siteSettings").get();
  if (!snap.exists) {
    return NextResponse.json(DEFAULT_SITE_SETTINGS);
  }
  return NextResponse.json({
    ...DEFAULT_SITE_SETTINGS,
    ...snap.data(),
  });
}

export async function PATCH(request: Request) {
  const verified = await verifyBearerIdToken(request);
  if (!verified.ok) {
    return NextResponse.json({ error: verified.error }, { status: verified.status });
  }
  if (!isSuperadminToken(verified.token)) {
    return NextResponse.json({ error: "Forbidden: Super Admin only." }, { status: 403 });
  }

  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json({ error: "Firestore not initialized." }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const testimonialsTitle =
    String(body.testimonialsTitle ?? DEFAULT_SITE_SETTINGS.testimonialsTitle).trim() ||
    DEFAULT_SITE_SETTINGS.testimonialsTitle;
  const testimonialsSubtitle =
    String(body.testimonialsSubtitle ?? DEFAULT_SITE_SETTINGS.testimonialsSubtitle).trim() ||
    DEFAULT_SITE_SETTINGS.testimonialsSubtitle;

  const rawList = Array.isArray(body.testimonials) ? body.testimonials : [];
  const testimonials: TestimonialItem[] = [0, 1, 2].map((idx) => {
    const item = (rawList[idx] ?? {}) as Record<string, unknown>;
    const fallback = DEFAULT_SITE_SETTINGS.testimonials[idx]!;
    return {
      clientName: String(item.clientName ?? fallback.clientName).trim(),
      roleCompany: String(item.roleCompany ?? fallback.roleCompany).trim(),
      reviewText: String(item.reviewText ?? fallback.reviewText).trim(),
    };
  });

  const payload: SiteSettingsPayload & { updatedAt: string } = {
    testimonialsTitle,
    testimonialsSubtitle,
    testimonials,
    updatedAt: new Date().toISOString(),
  };

  await db.collection("platformConfig").doc("siteSettings").set(payload, { merge: true });
  return NextResponse.json({ saved: true, settings: payload });
}
