import { NextResponse } from "next/server";
import { getFirebaseClientConfigStatus } from "@social/db";

export async function GET() {
  const firebase = getFirebaseClientConfigStatus(process.env);
  const workerUrl = process.env.WORKER_HEALTH_URL || "http://localhost:4001/health";

  return NextResponse.json({
    service: "social-by-aispace-queue",
    backend: firebase.configured ? "firestore" : "local_standby",
    firebaseConfigured: firebase.configured,
    workerEndpoint: workerUrl,
    retryPolicy: {
      strategy: "exponential_backoff",
      baseDelayMs: 5_000,
      maxDelayMs: 900_000,
      maxAttempts: 3,
    },
    idempotency: "pub:{orgId}:{postId}:{platform}:{scheduledIso}",
    timestamp: new Date().toISOString(),
  });
}
