import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";

export interface CatalogProductRecord {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: "in_stock" | "low_stock" | "out_of_stock";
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
    .collection("catalog")
    .orderBy("createdAt", "desc")
    .limit(200)
    .get();

  const products = snap.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as CatalogProductRecord[];

  return NextResponse.json({ organizationId: ctx.orgId, products });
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

  const itemsInput = Array.isArray(body.items) ? body.items : [body];
  const colRef = ctx.db.collection("organizations").doc(ctx.orgId).collection("catalog");
  const now = new Date().toISOString();
  const created: CatalogProductRecord[] = [];

  for (const raw of itemsInput.slice(0, 100)) {
    const row = raw as Record<string, unknown>;
    const name = String(row.name ?? "").trim();
    if (!name) continue;
    const stock =
      row.stock === "low_stock" || row.stock === "out_of_stock" ? row.stock : "in_stock";
    const docRef = colRef.doc();
    const record: CatalogProductRecord = {
      id: docRef.id,
      name,
      sku: String(row.sku ?? "").trim() || `SKU-${docRef.id.slice(0, 5).toUpperCase()}`,
      category: String(row.category ?? "").trim() || "General",
      price: Math.max(0, Math.round(Number(row.price) || 0)),
      stock,
      createdAt: now,
    };
    await docRef.set(record);
    created.push(record);
  }

  if (created.length === 0) {
    return NextResponse.json({ error: "At least one valid product name is required." }, { status: 400 });
  }

  return NextResponse.json({ products: created }, { status: 201 });
}

export async function DELETE(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Missing product id." }, { status: 400 });
  }

  await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("catalog")
    .doc(id)
    .delete();

  return NextResponse.json({ deleted: true, id });
}
