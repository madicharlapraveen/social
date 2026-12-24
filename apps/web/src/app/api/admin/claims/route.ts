import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminAuth, verifyBearerIdToken } from "@/lib/firebase-admin";
import { isSuperadminToken } from "@/lib/superadmin-auth";

const SetClaimsSchema = z.object({
  targetUid: z.string().min(1),
  role: z.enum(["superadmin", "agency_admin", "digital_marketer", "client_admin", "staff_user"]),
  orgId: z.string().min(1),
  brandIds: z.array(z.string()).default([]),
});

/**
 * Superadmin-only route to assign Firebase Custom Claims.
 * Enforces strict multi-tenant isolation inside Firestore Security Rules.
 */
export async function POST(request: Request) {
  const verified = await verifyBearerIdToken(request);
  if (!verified.ok) {
    return NextResponse.json({ error: verified.error }, { status: verified.status });
  }

  if (!isSuperadminToken(verified.token)) {
    return NextResponse.json(
      { error: "Forbidden. Only Ai Space Super Admins may update role claims." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = SetClaimsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const adminAuth = getAdminAuth();
  if (!adminAuth) {
    return NextResponse.json({ error: "Firebase Admin Auth unavailable." }, { status: 503 });
  }

  const { targetUid, role, orgId, brandIds } = parsed.data;
  await adminAuth.setCustomUserClaims(targetUid, { role, orgId, brandIds });

  return NextResponse.json({
    updated: true,
    targetUid,
    claims: { role, orgId, brandIds },
  });
}
