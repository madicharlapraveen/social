import { NextResponse } from "next/server";
import { getAdminFirestore, verifyBearerIdToken } from "@/lib/firebase-admin";
import { isSuperadminToken } from "@/lib/superadmin-auth";

async function requireSuperadmin(request: Request) {
  const verified = await verifyBearerIdToken(request);
  if (!verified.ok) {
    return { ok: false as const, response: NextResponse.json({ error: verified.error }, { status: verified.status }) };
  }
  if (!isSuperadminToken(verified.token)) {
    return { ok: false as const, response: NextResponse.json({ error: "Forbidden: Super Admin only." }, { status: 403 }) };
  }
  const db = getAdminFirestore();
  if (!db) {
    return { ok: false as const, response: NextResponse.json({ error: "Firestore not initialized." }, { status: 503 }) };
  }
  return { ok: true as const, db, uid: verified.token.uid };
}

export async function GET(request: Request) {
  const auth = await requireSuperadmin(request);
  if (!auth.ok) return auth.response;

  const orgsSnap = await auth.db.collection("organizations").limit(100).get();
  const vendors = await Promise.all(
    orgsSnap.docs.map(async (doc) => {
      const data = doc.data();
      const orgRef = auth.db.collection("organizations").doc(doc.id);
      const [creditsDoc, leadsSnap, ordersSnap, bookingsSnap] = await Promise.all([
        orgRef.collection("billing").doc("credits").get(),
        orgRef.collection("leads").get(),
        orgRef.collection("orders").get(),
        orgRef.collection("bookings").get(),
      ]);
      return {
        id: doc.id,
        name: String(data.name ?? doc.id),
        ownerUid: String(data.ownerUid ?? ""),
        ownerEmail: String(data.ownerEmail ?? ""),
        planId: String(data.planId ?? "free_trial"),
        status: String(data.status ?? "active"),
        planEndsAt: String(data.planEndsAt ?? ""),
        remarks: String(data.remarks ?? ""),
        credits: Number(creditsDoc.data()?.availableCredits ?? 100),
        counts: {
          leads: leadsSnap.size,
          orders: ordersSnap.size,
          bookings: bookingsSnap.size,
        },
        createdAt: String(data.createdAt ?? ""),
      };
    })
  );

  return NextResponse.json({ vendors });
}

export async function POST(request: Request) {
  const auth = await requireSuperadmin(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const name = String(body.name ?? "").trim();
  const ownerEmail = String(body.ownerEmail ?? "").trim();
  const planId = String(body.planId ?? "starter").trim() || "starter";
  const initialCredits = Math.max(0, Math.round(Number(body.credits ?? 600) || 600));
  const planEndsAt = String(body.planEndsAt ?? "").trim();

  if (!name) {
    return NextResponse.json({ error: "Vendor / Business name is required." }, { status: 400 });
  }

  const now = new Date().toISOString();
  const ref = auth.db.collection("organizations").doc();
  await ref.set({
    id: ref.id,
    name,
    ownerEmail,
    ownerUid: "",
    planId,
    status: "active",
    planEndsAt,
    timezone: "Asia/Kolkata",
    createdAt: now,
    updatedAt: now,
  });

  await ref.collection("billing").doc("credits").set({
    availableCredits: initialCredits,
    trialCredits: initialCredits,
    usedLast30Days: 0,
    planId,
    updatedAt: now,
  });

  await ref.collection("creditActivity").add({
    title: `Assigned ${planId} plan`,
    subtitle: "Super Admin manual provisioning",
    delta: initialCredits,
    kind: "grant",
    createdAt: now,
  });

  return NextResponse.json({ id: ref.id, created: true }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireSuperadmin(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const orgId = String(body.orgId ?? "").trim();
  if (!orgId) {
    return NextResponse.json({ error: "orgId is required." }, { status: 400 });
  }

  const orgRef = auth.db.collection("organizations").doc(orgId);
  const now = new Date().toISOString();
  const updates: Record<string, unknown> = { updatedAt: now };

  if (body.status === "active" || body.status === "suspended") {
    updates.status = body.status;
  }
  if (typeof body.planId === "string" && body.planId.trim()) {
    updates.planId = body.planId.trim();
  }
  if (typeof body.planEndsAt === "string") {
    updates.planEndsAt = body.planEndsAt.trim();
  }
  if (typeof body.remarks === "string") {
    updates.remarks = body.remarks.trim();
  }

  await orgRef.set(updates, { merge: true });

  const creditsToAdd = Math.round(Number(body.creditsToAdd ?? 0) || 0);
  if (creditsToAdd > 0) {
    const creditsRef = orgRef.collection("billing").doc("credits");
    await auth.db.runTransaction(async (tx) => {
      const snap = await tx.get(creditsRef);
      const current = snap.exists ? Number(snap.data()?.availableCredits ?? 0) : 100;
      tx.set(
        creditsRef,
        {
          availableCredits: current + creditsToAdd,
          planId: updates.planId ?? snap.data()?.planId ?? "starter",
          updatedAt: now,
        },
        { merge: true }
      );
    });
    await orgRef.collection("creditActivity").add({
      title: `Manual plan top-up (${String(updates.planId ?? "credits")})`,
      subtitle: String(body.remarks ?? "Assigned by Super Admin").trim() || "Assigned by Super Admin",
      delta: creditsToAdd,
      kind: "grant",
      createdAt: now,
    });
  }

  return NextResponse.json({ updated: true, orgId });
}

export async function DELETE(request: Request) {
  const auth = await requireSuperadmin(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const orgId = searchParams.get("orgId")?.trim();
  if (!orgId) {
    return NextResponse.json({ error: "Missing orgId." }, { status: 400 });
  }

  await auth.db.collection("organizations").doc(orgId).delete();
  return NextResponse.json({ deleted: true, orgId });
}
