import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";

export interface QuickReplyRecord {
  id: string;
  shortcut: string;
  title: string;
  content: string;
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
    .collection("quickReplies")
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();

  const quickReplies = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as QuickReplyRecord[];
  return NextResponse.json({ organizationId: ctx.orgId, quickReplies });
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

  const title = String(body.title ?? "").trim();
  const content = String(body.content ?? "").trim();
  const rawShortcut = String(body.shortcut ?? "").trim().replace(/^\/+/, "");
  const shortcut = rawShortcut ? `/${rawShortcut.toLowerCase().replace(/\s+/g, "-")}` : "/reply";

  if (!title || !content) {
    return NextResponse.json({ error: "Title and reply text are required." }, { status: 400 });
  }

  const now = new Date().toISOString();
  const ref = ctx.db.collection("organizations").doc(ctx.orgId).collection("quickReplies").doc();
  const record: QuickReplyRecord = {
    id: ref.id,
    shortcut,
    title,
    content,
    createdAt: now,
  };

  await ref.set(record);
  return NextResponse.json({ quickReply: record }, { status: 201 });
}

export async function DELETE(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) return NextResponse.json({ error: "Missing id." }, { status: 400 });

  await ctx.db.collection("organizations").doc(ctx.orgId).collection("quickReplies").doc(id).delete();
  return NextResponse.json({ deleted: true, id });
}
