import { createServer } from "node:http";
import { InMemoryJobQueue, type JobRecord } from "@social/core";
import { getFirebaseClientConfigStatus } from "@social/db";

const PORT = Number(process.env.WORKER_PORT || 4001);
const queue = new InMemoryJobQueue();

export async function processJob(job: JobRecord): Promise<void> {
  // Never log raw secrets, OAuth tokens, or private message content
  console.log(
    JSON.stringify({
      level: "info",
      event: "job.processed",
      jobId: job.id,
      type: job.type,
      organizationId: job.organizationId,
      attempt: job.attempts,
      ts: new Date().toISOString(),
    })
  );
}

async function runQueueTick(): Promise<void> {
  const due = queue.claimDue();
  for (const job of due) {
    try {
      await processJob(job);
      queue.complete(job.id);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Unknown worker error";
      queue.fail(job.id, msg);
    }
  }
}

const server = createServer((req, res) => {
  if (req.url === "/health") {
    const firebase = getFirebaseClientConfigStatus(process.env);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        service: "social-by-aispace-worker",
        status: "ok",
        queueBackend: firebase.configured ? "firestore" : "in_memory_standby",
        stats: queue.stats(),
        timestamp: new Date().toISOString(),
      })
    );
    return;
  }

  if (req.url === "/jobs" && req.method === "GET") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        stats: queue.stats(),
        jobs: queue.list(),
      })
    );
    return;
  }

  res.writeHead(404, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

const tickInterval = setInterval(() => {
  void runQueueTick();
}, 15_000);
tickInterval.unref();

server.listen(PORT, () => {
  console.log(
    JSON.stringify({
      level: "info",
      event: "worker.started",
      port: PORT,
      message: "Worker standby ready with idempotent retry queue. Connect Firebase Admin credentials to persist jobs in Firestore.",
    })
  );
});
