import { getAdminFirestore } from "@/lib/firebase-admin";

export type CreditActionKind =
  | "ai_text_reply"
  | "ai_photo_reply"
  | "ai_voice_reply"
  | "whatsapp_utility_template"
  | "whatsapp_marketing_broadcast"
  | "human_reply";

export const CREDIT_COST_MAP: Record<CreditActionKind, number> = {
  ai_text_reply: 1,
  ai_photo_reply: 5,
  ai_voice_reply: 10,
  whatsapp_utility_template: 1,
  whatsapp_marketing_broadcast: 2,
  human_reply: 0,
};

export interface OrgCreditsState {
  availableCredits: number;
  trialCredits: number;
  usedLast30Days: number;
  planId: string;
  updatedAt: string;
}

export async function getOrInitOrgCredits(orgId: string): Promise<OrgCreditsState> {
  const db = getAdminFirestore();
  if (!db) {
    return {
      availableCredits: 100,
      trialCredits: 100,
      usedLast30Days: 0,
      planId: "free_trial",
      updatedAt: new Date().toISOString(),
    };
  }

  const ref = db.collection("organizations").doc(orgId).collection("billing").doc("credits");
  const snap = await ref.get();
  if (snap.exists) {
    const d = snap.data()!;
    return {
      availableCredits: Number(d.availableCredits ?? 0),
      trialCredits: Number(d.trialCredits ?? 0),
      usedLast30Days: Number(d.usedLast30Days ?? 0),
      planId: String(d.planId ?? "free_trial"),
      updatedAt: String(d.updatedAt ?? ""),
    };
  }

  const now = new Date().toISOString();
  const initial: OrgCreditsState = {
    availableCredits: 100,
    trialCredits: 100,
    usedLast30Days: 0,
    planId: "free_trial",
    updatedAt: now,
  };
  await ref.set(initial);
  await db
    .collection("organizations")
    .doc(orgId)
    .collection("creditActivity")
    .add({
      title: "Trial grant",
      subtitle: "Welcome credits",
      delta: 100,
      kind: "grant",
      createdAt: now,
    });
  return initial;
}

/**
 * Atomically deducts credits inside a Firestore transaction.
 * Returns `{ ok: false }` if balance is insufficient (never goes negative).
 */
export async function deductOrgCredits(params: {
  orgId: string;
  action: CreditActionKind;
  units?: number;
  description: string;
}): Promise<{ ok: boolean; deducted: number; remaining: number; reason?: string }> {
  const cost = CREDIT_COST_MAP[params.action] * Math.max(1, params.units ?? 1);
  if (cost === 0) {
    return { ok: true, deducted: 0, remaining: 0 };
  }

  const db = getAdminFirestore();
  if (!db) {
    return { ok: false, deducted: 0, remaining: 0, reason: "Firestore not initialized." };
  }

  const ref = db.collection("organizations").doc(params.orgId).collection("billing").doc("credits");
  const now = new Date().toISOString();

  const res = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.exists ? Number(snap.data()?.availableCredits ?? 0) : 100;
    const used = snap.exists ? Number(snap.data()?.usedLast30Days ?? 0) : 0;

    if (current < cost) {
      return { ok: false, remaining: current, reason: "Insufficient credits." };
    }

    const nextBalance = current - cost;
    tx.set(
      ref,
      {
        availableCredits: nextBalance,
        usedLast30Days: used + cost,
        updatedAt: now,
        ...(snap.exists ? {} : { trialCredits: 100, planId: "free_trial" }),
      },
      { merge: true }
    );
    return { ok: true, remaining: nextBalance };
  });

  if (res.ok) {
    await db
      .collection("organizations")
      .doc(params.orgId)
      .collection("creditActivity")
      .add({
        title: params.description,
        subtitle: params.action.replace(/_/g, " "),
        delta: -cost,
        kind: "usage",
        createdAt: now,
      });
  }

  return { ok: res.ok, deducted: res.ok ? cost : 0, remaining: res.remaining, reason: res.reason };
}

/**
 * Refunds credits when an outbound WhatsApp/Instagram API send fails.
 */
export async function refundOrgCredits(params: {
  orgId: string;
  amount: number;
  reason: string;
}): Promise<void> {
  if (params.amount <= 0) return;
  const db = getAdminFirestore();
  if (!db) return;

  const ref = db.collection("organizations").doc(params.orgId).collection("billing").doc("credits");
  const now = new Date().toISOString();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.exists ? Number(snap.data()?.availableCredits ?? 0) : 0;
    const used = snap.exists ? Number(snap.data()?.usedLast30Days ?? 0) : 0;
    tx.set(
      ref,
      {
        availableCredits: current + params.amount,
        usedLast30Days: Math.max(0, used - params.amount),
        updatedAt: now,
      },
      { merge: true }
    );
  });

  await db
    .collection("organizations")
    .doc(params.orgId)
    .collection("creditActivity")
    .add({
      title: `Refund: ${params.reason}`,
      subtitle: "Failed send refund",
      delta: params.amount,
      kind: "refund",
      createdAt: now,
    });
}
