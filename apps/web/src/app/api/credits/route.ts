import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";
import { getOrInitOrgCredits } from "@/lib/credits-ledger";

export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const [state, activitySnap] = await Promise.all([
    getOrInitOrgCredits(ctx.orgId),
    ctx.db
      .collection("organizations")
      .doc(ctx.orgId)
      .collection("creditActivity")
      .orderBy("createdAt", "desc")
      .limit(30)
      .get(),
  ]);

  const activity = activitySnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return NextResponse.json({
    organizationId: ctx.orgId,
    credits: state,
    activity,
  });
}
