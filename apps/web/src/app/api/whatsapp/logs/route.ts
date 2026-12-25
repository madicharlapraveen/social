import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";

export interface WaMessageLogItem {
  id: string;
  recipient: string;
  sender: string;
  direction: "incoming" | "outgoing";
  triggeredVia: string;
  status: "sent" | "delivered" | "read" | "failed" | "received";
  body: string;
  createdAt: string;
}

export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  const url = new URL(request.url);
  const directionFilter = (url.searchParams.get("direction") || "all").toLowerCase();
  const statusFilter = (url.searchParams.get("status") || "all").toLowerCase();
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();

  const logs: WaMessageLogItem[] = [];

  try {
    const snap = await ctx.db
      .collection("organizations")
      .doc(ctx.orgId)
      .collection("messages")
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();

    for (const doc of snap.docs) {
      const d = doc.data();
      const channel = String(d.channel ?? "whatsapp").toLowerCase();
      if (channel !== "whatsapp") continue;

      const dirRaw = String(d.direction ?? "outgoing").toLowerCase();
      const direction: "incoming" | "outgoing" =
        dirRaw === "inbound" || dirRaw === "incoming" ? "incoming" : "outgoing";

      const item: WaMessageLogItem = {
        id: doc.id,
        recipient: String(d.to ?? d.recipient ?? d.contactPhone ?? d.contactName ?? "Customer"),
        sender: String(d.from ?? d.sender ?? (direction === "incoming" ? d.contactPhone ?? "Customer" : "WhatsApp Bot")),
        direction,
        triggeredVia: String(d.triggeredVia ?? d.source ?? (direction === "incoming" ? "Webhook" : "AI Assistant")),
        status: (String(d.status ?? (direction === "incoming" ? "received" : "sent")).toLowerCase() as WaMessageLogItem["status"]),
        body: String(d.text ?? d.body ?? ""),
        createdAt: String(d.createdAt ?? new Date().toISOString()),
      };

      if (directionFilter !== "all" && item.direction !== directionFilter) continue;
      if (statusFilter !== "all" && item.status !== statusFilter) continue;
      if (
        q &&
        !item.recipient.toLowerCase().includes(q) &&
        !item.sender.toLowerCase().includes(q) &&
        !item.body.toLowerCase().includes(q)
      ) {
        continue;
      }

      logs.push(item);
    }
  } catch {
    // Return empty logs if collection index/records do not exist yet
  }

  return NextResponse.json({ organizationId: ctx.orgId, logs });
}
