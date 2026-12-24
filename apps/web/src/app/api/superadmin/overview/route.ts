import { NextResponse } from "next/server";
import { getAdminAuth, getAdminFirestore, getFirebaseAdminStatus, verifyBearerIdToken } from "@/lib/firebase-admin";
import { getR2ConfigStatus } from "@/lib/r2-storage";
import { isSuperadminToken } from "@/lib/superadmin-auth";

/**
 * Strictly server-verified Super Admin overview route.
 * Requires a valid Firebase ID token whose `role === "superadmin"` OR
 * whose verified email is in the server's SUPERADMIN_EMAILS allowlist.
 */
export async function GET(request: Request) {
  const verified = await verifyBearerIdToken(request);
  if (!verified.ok) {
    return NextResponse.json({ error: verified.error }, { status: verified.status });
  }

  if (!isSuperadminToken(verified.token)) {
    return NextResponse.json(
      { error: "Access denied. This account is not an Ai Space Super Admin." },
      { status: 403 }
    );
  }

  const adminStatus = getFirebaseAdminStatus();
  const r2Status = getR2ConfigStatus();
  const db = getAdminFirestore();
  const adminAuth = getAdminAuth();

  const organizations: Array<{
    id: string;
    name: string;
    planId: string;
    ownerUid: string;
    createdAt: string;
  }> = [];

  if (db) {
    try {
      const snap = await db.collection("organizations").limit(50).get();
      for (const doc of snap.docs) {
        const d = doc.data();
        organizations.push({
          id: doc.id,
          name: String(d.name ?? "Unnamed workspace"),
          planId: String(d.planId ?? "starter"),
          ownerUid: String(d.ownerUid ?? ""),
          createdAt: String(d.createdAt ?? ""),
        });
      }
    } catch {
      // Safe fallback
    }
  }

  const users: Array<{
    uid: string;
    email: string;
    role: string;
    orgId: string;
    brandIds: string[];
  }> = [];

  if (adminAuth) {
    try {
      const listed = await adminAuth.listUsers(50);
      for (const u of listed.users) {
        const claims = u.customClaims ?? {};
        users.push({
          uid: u.uid,
          email: u.email ?? "",
          role: typeof claims.role === "string" ? claims.role : "unassigned",
          orgId: typeof claims.orgId === "string" ? claims.orgId : "",
          brandIds: Array.isArray(claims.brandIds)
            ? claims.brandIds.map((b) => String(b))
            : [],
        });
      }
    } catch {
      // Safe fallback
    }
  }

  return NextResponse.json({
    superadminEmail: verified.token.email ?? "",
    platform: {
      name: "Social by Aispace",
      focusMode: "whatsapp_instagram_ai",
      firebaseAdminConfigured: adminStatus.configured,
      r2Configured: r2Status.configured,
      whatsappConfigured: Boolean(
        process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN
      ),
      instagramConfigured: Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET),
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
    },
    counts: {
      organizations: organizations.length,
      users: users.length,
    },
    organizations,
    users,
    checkedAt: new Date().toISOString(),
  });
}
