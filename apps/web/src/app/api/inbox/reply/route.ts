import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminFirestore, verifyBearerIdToken } from "@/lib/firebase-admin";
import { replyInstagramComment, sendWhatsAppText } from "@/lib/meta-sender";

const ReplyRequestSchema = z.object({
  threadId: z.string().min(1).max(180),
  channel: z.enum(["whatsapp", "instagram"]),
  recipient: z.string().min(1).max(120),
  text: z.string().min(1).max(2000),
  commentId: z.string().optional(),
});

/**
 * Protected human-approved reply sender.
 * Verifies Firebase ID token, records outbound message in Firestore,
 * and dispatches via official Meta Cloud API when tokens are configured.
 */
export async function POST(request: Request) {
  const verified = await verifyBearerIdToken(request);
  if (!verified.ok) {
    return NextResponse.json({ error: verified.error }, { status: verified.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = ReplyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json({ error: "Firebase Admin Firestore unavailable." }, { status: 503 });
  }

  const orgId =
    typeof verified.token.orgId === "string" && verified.token.orgId.trim()
      ? verified.token.orgId.trim()
      : `org_${verified.token.uid.slice(0, 12)}`;
  const { threadId, channel, recipient, text, commentId } = parsed.data;

  const sendResult =
    channel === "whatsapp"
      ? await sendWhatsAppText({ orgId, to: recipient, text })
      : commentId
        ? await replyInstagramComment({ commentId, text })
        : {
            status: "permission_required" as const,
            apiVersion: process.env.META_GRAPH_API_VERSION?.trim() || "v27.0",
            error: "Instagram DM token or commentId is required for live outbound send.",
          };

  const now = new Date().toISOString();
  const threadRef = db
    .collection("organizations")
    .doc(orgId)
    .collection("inboxThreads")
    .doc(threadId);
  const msgRef = threadRef.collection("messages").doc();

  await msgRef.set({
    id: msgRef.id,
    direction: "outbound",
    text,
    approvedByUid: verified.token.uid,
    deliveryStatus: sendResult.status,
    externalMessageId: sendResult.externalMessageId ?? null,
    providerError: sendResult.error ?? null,
    createdAt: now,
  });

  await threadRef.set(
    {
      status: sendResult.status === "sent" ? "replied" : "pending_channel_credentials",
      unread: false,
      draftReply: null,
      updatedAt: now,
    },
    { merge: true }
  );

  return NextResponse.json({
    saved: true,
    organizationId: orgId,
    threadId,
    messageId: msgRef.id,
    delivery: sendResult,
  });
}
