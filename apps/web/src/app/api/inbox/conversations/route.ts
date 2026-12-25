import { NextResponse } from "next/server";
import { resolveVerifiedOrg } from "@/lib/org-context";

export async function GET(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }

  try {
    const snap = await ctx.db
      .collection("organizations")
      .doc(ctx.orgId)
      .collection("inboxThreads")
      .orderBy("updatedAt", "desc")
      .limit(40)
      .get();

    const conversations = await Promise.all(
      snap.docs.map(async (doc) => {
        const d = doc.data();
        const msgSnap = await doc.ref
          .collection("messages")
          .orderBy("createdAt", "asc")
          .limit(30)
          .get();

        const messages = msgSnap.docs.map((m) => {
          const md = m.data();
          const created = String(md.createdAt ?? "");
          return {
            id: m.id,
            direction: md.direction === "outbound" ? ("outbound" as const) : ("inbound" as const),
            text: String(md.text ?? ""),
            time: created ? created.slice(11, 16) : "Now",
          };
        });

        const sender = String(d.contactName ?? d.contactId ?? "Customer");
        const channelRaw = String(d.channel ?? "whatsapp").toLowerCase();
        const channel =
          channelRaw === "instagram"
            ? ("Instagram" as const)
            : channelRaw === "facebook"
              ? ("Facebook" as const)
              : ("WhatsApp" as const);

        const lastMsg = messages[messages.length - 1];
        return {
          id: doc.id,
          recipient: String(d.contactId ?? sender),
          accountId:
            channel === "WhatsApp" ? "acc-wa" : channel === "Instagram" ? "acc-ig" : "acc-fb",
          sender,
          initials: sender
            .split(/\s+/)
            .map((p) => p[0] || "")
            .join("")
            .slice(0, 2)
            .toUpperCase() || "CU",
          avatarBg:
            channel === "WhatsApp" ? "#10b981" : channel === "Instagram" ? "#e1268c" : "#2563eb",
          channel,
          assignedTo: d.assignedTo === "mine" ? ("mine" as const) : ("unassigned" as const),
          tags: Array.isArray(d.tags) ? d.tags.map((t) => String(t)) : [],
          snippet: lastMsg?.text || String(d.lastMessage ?? ""),
          timeLabel: lastMsg?.time || "Now",
          unread: d.unread ? 1 : 0,
          messages,
          isLive: true,
        };
      })
    );

    return NextResponse.json({ organizationId: ctx.orgId, conversations });
  } catch {
    return NextResponse.json({ organizationId: ctx.orgId, conversations: [] });
  }
}

export async function PATCH(request: Request) {
  const ctx = await resolveVerifiedOrg(request);
  if (!ctx.ok) {
    return NextResponse.json({ error: ctx.error }, { status: ctx.status });
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const threadId = String(body.threadId ?? "").trim();
  if (!threadId) {
    return NextResponse.json({ error: "threadId is required." }, { status: 400 });
  }

  const update: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (body.assignedTo === "mine" || body.assignedTo === "unassigned") {
    update.assignedTo = body.assignedTo;
  }
  if (Array.isArray(body.tags)) {
    update.tags = body.tags.map((t) => String(t));
  }
  if (typeof body.unread === "boolean") {
    update.unread = body.unread;
  }

  await ctx.db
    .collection("organizations")
    .doc(ctx.orgId)
    .collection("inboxThreads")
    .doc(threadId)
    .set(update, { merge: true });

  return NextResponse.json({ updated: true, threadId });
}
