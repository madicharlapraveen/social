import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";

export interface IgDeliveryRecord {
  id: string;
  campaignId: string;
  campaignName: string;
  commentId: string;
  actorId: string;
  commentText: string;
  matchedKeyword: string;
  publicReplyStatus: string;
  dmStatus: string;
  createdAt: string;
}

export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const snap = await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("igDeliveries")
    .orderBy("createdAt", "desc")
    .limit(100)
    .get();

  const deliveries = snap.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  })) as IgDeliveryRecord[];

  return NextResponse.json({ organizationId: ctx.orgId, deliveries });
}
