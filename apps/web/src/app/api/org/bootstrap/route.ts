import { NextResponse } from "next/server";
import { getAdminFirestore, verifyBearerIdToken } from "@/lib/firebase-admin";

/**
 * Server-verified tenant bootstrap route.
 * Never accepts `organizationId` or `role` from browser input.
 */
export async function GET(request: Request) {
  const verified = await verifyBearerIdToken(request);
  if (!verified.ok) {
    return NextResponse.json({ error: verified.error }, { status: verified.status });
  }

  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json(
      { error: "Firebase Admin Firestore is not initialized." },
      { status: 503 }
    );
  }

  const uid = verified.token.uid;
  const email = verified.token.email ?? "";
  const userRef = db.collection("users").doc(uid);
  const userSnap = await userRef.get();

  if (userSnap.exists && userSnap.data()?.defaultOrganizationId) {
    const orgId = String(userSnap.data()?.defaultOrganizationId);
    const orgSnap = await db.collection("organizations").doc(orgId).get();
    return NextResponse.json({
      verifiedUid: uid,
      organizationId: orgId,
      organization: orgSnap.data() ?? null,
    });
  }

  const orgId = `org_${uid.slice(0, 12)}`;
  const now = new Date().toISOString();
  const orgData = {
    id: orgId,
    name: "My Aispace Workspace",
    timezone: "Asia/Kolkata",
    planId: "starter",
    ownerUid: uid,
    createdAt: now,
    updatedAt: now,
  };

  await db.runTransaction(async (tx) => {
    tx.set(db.collection("organizations").doc(orgId), orgData);
    tx.set(db.collection("organizations").doc(orgId).collection("members").doc(uid), {
      userId: uid,
      organizationId: orgId,
      email,
      role: "owner",
      brandIds: [],
      createdAt: now,
    });
    tx.set(userRef, {
      uid,
      email,
      defaultOrganizationId: orgId,
      updatedAt: now,
    }, { merge: true });
  });

  return NextResponse.json({
    verifiedUid: uid,
    organizationId: orgId,
    organization: orgData,
    created: true,
  });
}

export async function PATCH(request: Request) {
  const verified = await verifyBearerIdToken(request);
  if (!verified.ok) {
    return NextResponse.json({ error: verified.error }, { status: verified.status });
  }

  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json(
      { error: "Firebase Admin Firestore is not initialized." },
      { status: 503 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const name = String(body.name ?? "").trim();
  if (!name || name.length > 100) {
    return NextResponse.json(
      { error: "Business name must be between 1 and 100 characters." },
      { status: 400 }
    );
  }

  const uid = verified.token.uid;
  const userSnap = await db.collection("users").doc(uid).get();
  const orgId = userSnap.data()?.defaultOrganizationId
    ? String(userSnap.data()?.defaultOrganizationId)
    : `org_${uid.slice(0, 12)}`;

  const updatedAt = new Date().toISOString();
  await db
    .collection("organizations")
    .doc(orgId)
    .set({ name, updatedAt }, { merge: true });

  return NextResponse.json({ saved: true, organizationId: orgId, name, updatedAt });
}
