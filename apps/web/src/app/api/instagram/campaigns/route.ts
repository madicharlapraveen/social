import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";

export interface IgAutoDmCampaign {
  id: string;
  name: string;
  active: boolean;
  targetScope: "all_posts" | "specific_post";
  postIdOrUrl: string;
  matchMode: "contains" | "exact" | "any_comment";
  keywords: string[];
  publicReplyVariants: string[];
  requireFollowGate: boolean;
  followGatePrompt: string;
  dmText: string;
  buttonTitle: string;
  buttonUrl: string;
  autoCreateLead: boolean;
  safetyMode: "controlled_auto" | "approval_required";
  sentCount: number;
  createdAt: string;
}

export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  const orgRef = ctx.db.collection("organizations").doc(ctx.orgId);

  const [campaignsSnap, accountDoc] = await Promise.all([
    orgRef.collection("igCampaigns").orderBy("createdAt", "desc").limit(50).get(),
    orgRef.collection("socialAccounts").doc("instagram_primary").get(),
  ]);

  const campaigns = campaignsSnap.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as IgAutoDmCampaign[];

  return NextResponse.json({
    organizationId: ctx.orgId,
    webhookUrl: `${appUrl.replace(/\/$/, "")}/api/meta/webhook`,
    oauthStartUrl: "/api/meta/oauth/start?provider=Instagram",
    instagramConnected:
      accountDoc.exists && String(accountDoc.data()?.status ?? "") === "connected",
    instagramHandle: accountDoc.exists ? String(accountDoc.data()?.handle ?? "") : "",
    campaigns,
  });
}

export async function POST(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const name = String(body.name ?? "").trim();
  const dmText = String(body.dmText ?? "").trim();
  if (!name || !dmText) {
    return NextResponse.json(
      { error: "Campaign name and DM message text are required." },
      { status: 400 }
    );
  }

  const matchMode =
    body.matchMode === "exact" || body.matchMode === "any_comment"
      ? body.matchMode
      : "contains";
  const keywords = Array.isArray(body.keywords)
    ? body.keywords.map((k) => String(k).trim()).filter(Boolean)
    : String(body.keywords ?? "")
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);

  if (matchMode !== "any_comment" && keywords.length === 0) {
    return NextResponse.json(
      { error: "Add at least one trigger keyword or choose Any comment." },
      { status: 400 }
    );
  }

  const publicReplyVariants = Array.isArray(body.publicReplyVariants)
    ? body.publicReplyVariants.map((v) => String(v).trim()).filter(Boolean)
    : String(body.publicReplyVariants ?? "")
        .split("\n")
        .map((v) => v.trim())
        .filter(Boolean);

  const now = new Date().toISOString();
  const ref = ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("igCampaigns")
    .doc();

  const campaign: IgAutoDmCampaign = {
    id: ref.id,
    name,
    active: body.active !== false,
    targetScope: body.targetScope === "specific_post" ? "specific_post" : "all_posts",
    postIdOrUrl: String(body.postIdOrUrl ?? "").trim(),
    matchMode,
    keywords,
    publicReplyVariants,
    requireFollowGate: Boolean(body.requireFollowGate),
    followGatePrompt: String(
      body.followGatePrompt ??
        "Follow our Instagram page first, then tap below so we can send your link."
    ).trim(),
    dmText,
    buttonTitle: String(body.buttonTitle ?? "").trim(),
    buttonUrl: String(body.buttonUrl ?? "").trim(),
    autoCreateLead: body.autoCreateLead !== false,
    safetyMode: body.safetyMode === "controlled_auto" ? "controlled_auto" : "approval_required",
    sentCount: 0,
    createdAt: now,
  };

  await ref.set(campaign);
  return NextResponse.json({ campaign }, { status: 201 });
}

export async function DELETE(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Missing campaign id." }, { status: 400 });
  }

  await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("igCampaigns")
    .doc(id)
    .delete();

  return NextResponse.json({ deleted: true, id });
}
