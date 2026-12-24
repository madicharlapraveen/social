import { NextResponse } from "next/server";
import { chunkKnowledgeText } from "@social/core";
import { resolveVerifiedOrg } from "@/lib/org-context";

export interface KnowledgeDocRecord {
  id: string;
  title: string;
  kind: "Website" | "Document" | "Text";
  content: string;
  passagesCount: number;
  passages: string[];
  createdAt: string;
}

export interface KnowledgeMemoryRecord {
  id: string;
  fact: string;
  source: string;
  createdAt: string;
}

export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const orgRef = ctx.db.collection("organizations").doc(ctx.orgId);
  const [docsSnap, memSnap] = await Promise.all([
    orgRef.collection("knowledgeDocs").orderBy("createdAt", "desc").limit(50).get(),
    orgRef.collection("knowledgeMemory").orderBy("createdAt", "desc").limit(50).get(),
  ]);

  const documents = docsSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as KnowledgeDocRecord[];
  const memory = memSnap.docs.map((m) => ({ id: m.id, ...m.data() })) as KnowledgeMemoryRecord[];

  return NextResponse.json({ organizationId: ctx.orgId, documents, memory });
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

  const orgRef = ctx.db.collection("organizations").doc(ctx.orgId);
  const now = new Date().toISOString();

  if (body.entryType === "memory") {
    const fact = String(body.fact ?? "").trim();
    if (!fact) {
      return NextResponse.json({ error: "fact is required." }, { status: 400 });
    }
    const ref = orgRef.collection("knowledgeMemory").doc();
    const record: KnowledgeMemoryRecord = {
      id: ref.id,
      fact,
      source: String(body.source ?? "Manual note").trim(),
      createdAt: now,
    };
    await ref.set(record);
    return NextResponse.json({ memory: record }, { status: 201 });
  }

  const title = String(body.title ?? "").trim();
  const content = String(body.content ?? "").trim() || title;
  if (!title) {
    return NextResponse.json({ error: "title is required." }, { status: 400 });
  }

  const kind =
    body.kind === "Website" || body.kind === "Text" ? body.kind : "Document";
  const passages = chunkKnowledgeText(content, { maxChars: 600 });
  const ref = orgRef.collection("knowledgeDocs").doc();
  const record: KnowledgeDocRecord = {
    id: ref.id,
    title,
    kind,
    content,
    passagesCount: passages.length,
    passages,
    createdAt: now,
  };

  await ref.set(record);
  return NextResponse.json({ document: record }, { status: 201 });
}

export async function DELETE(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  const kind = searchParams.get("kind") === "memory" ? "knowledgeMemory" : "knowledgeDocs";
  if (!id) {
    return NextResponse.json({ error: "Missing id." }, { status: 400 });
  }

  await ctx.db.collection("organizations").doc(ctx.orgId).collection(kind).doc(id).delete();
  return NextResponse.json({ deleted: true, id });
}
