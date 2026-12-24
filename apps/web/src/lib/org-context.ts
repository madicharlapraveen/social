import type { Firestore } from "firebase-admin/firestore";
import { getAdminFirestore, verifyBearerIdToken } from "@/lib/firebase-admin";

export async function resolveVerifiedOrg(request: Request): Promise<
  | { ok: true; uid: string; email: string; orgId: string; db: Firestore }
  | { ok: false; status: number; error: string }
> {
  const verified = await verifyBearerIdToken(request);
  if (!verified.ok) return verified;

  const db = getAdminFirestore();
  if (!db) {
    return {
      ok: false,
      status: 503,
      error: "Firebase Admin Firestore is not initialized.",
    };
  }

  const uid = verified.token.uid;
  const email = verified.token.email ?? "";
  const userSnap = await db.collection("users").doc(uid).get();
  const orgId = userSnap.data()?.defaultOrganizationId
    ? String(userSnap.data()?.defaultOrganizationId)
    : `org_${uid.slice(0, 12)}`;

  return { ok: true, uid, email, orgId, db };
}
