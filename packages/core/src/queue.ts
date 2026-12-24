import type { JobRecord, JobType } from "./domain.js";

export type FailureKind = "transient" | "permanent";

export function buildPublishIdempotencyKey(params: {
  organizationId: string;
  postId: string;
  platform: string;
  scheduledIso: string;
}): string {
  return `pub:${params.organizationId}:${params.postId}:${params.platform.toLowerCase()}:${params.scheduledIso}`;
}

export function computeBackoffMs(attempt: number, baseMs = 5_000, maxMs = 15 * 60 * 1_000): number {
  const safeAttempt = Math.max(1, attempt);
  return Math.min(maxMs, baseMs * Math.pow(2, safeAttempt - 1));
}

export function classifyErrorKind(message: string): FailureKind {
  const lower = message.toLowerCase();
  if (
    lower.includes("rate limit") ||
    lower.includes("timeout") ||
    lower.includes("temporar") ||
    lower.includes("econnreset") ||
    lower.includes("503") ||
    lower.includes("429")
  ) {
    return "transient";
  }
  return "permanent";
}

export interface EnqueueJobInput {
  organizationId: string;
  type: JobType;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  runAt: string;
  maxAttempts?: number;
}

export interface QueueStats {
  pending: number;
  running: number;
  completed: number;
  failed: number;
  deadLetter: number;
}

/**
 * Storage-agnostic durable queue engine contract.
 * Backed by `InMemoryJobQueue` for automated tests and local standby,
 * and mapped to Firestore `organizations/{orgId}/jobs` when Firebase is connected.
 */
export class InMemoryJobQueue {
  private readonly jobsById = new Map<string, JobRecord>();
  private readonly idByIdempotencyKey = new Map<string, string>();
  private counter = 0;

  enqueue(input: EnqueueJobInput, nowIso = new Date().toISOString()): {
    job: JobRecord;
    deduplicated: boolean;
  } {
    const existingId = this.idByIdempotencyKey.get(input.idempotencyKey);
    if (existingId) {
      const existing = this.jobsById.get(existingId);
      if (existing) {
        return { job: existing, deduplicated: true };
      }
    }

    this.counter += 1;
    const id = `job_${this.counter}`;
    const job: JobRecord = {
      id,
      organizationId: input.organizationId,
      type: input.type,
      idempotencyKey: input.idempotencyKey,
      payload: input.payload,
      status: "pending",
      attempts: 0,
      maxAttempts: input.maxAttempts ?? 3,
      runAt: input.runAt,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.jobsById.set(id, job);
    this.idByIdempotencyKey.set(input.idempotencyKey, id);
    return { job, deduplicated: false };
  }

  claimDue(nowIso = new Date().toISOString()): JobRecord[] {
    const nowMs = Date.parse(nowIso);
    const claimed: JobRecord[] = [];
    for (const job of this.jobsById.values()) {
      if (job.status !== "pending") continue;
      if (Date.parse(job.runAt) > nowMs) continue;
      const updated: JobRecord = {
        ...job,
        status: "running",
        attempts: job.attempts + 1,
        updatedAt: nowIso,
      };
      this.jobsById.set(job.id, updated);
      claimed.push(updated);
    }
    return claimed;
  }

  complete(jobId: string, nowIso = new Date().toISOString()): JobRecord | null {
    const job = this.jobsById.get(jobId);
    if (!job) return null;
    const updated: JobRecord = { ...job, status: "completed", lastError: undefined, updatedAt: nowIso };
    this.jobsById.set(jobId, updated);
    return updated;
  }

  fail(
    jobId: string,
    errorMessage: string,
    nowIso = new Date().toISOString()
  ): JobRecord | null {
    const job = this.jobsById.get(jobId);
    if (!job) return null;

    const kind = classifyErrorKind(errorMessage);
    const exhausted = job.attempts >= job.maxAttempts;

    if (kind === "transient" && !exhausted) {
      const delayMs = computeBackoffMs(job.attempts);
      const nextRunAt = new Date(Date.parse(nowIso) + delayMs).toISOString();
      const updated: JobRecord = {
        ...job,
        status: "pending",
        runAt: nextRunAt,
        lastError: errorMessage,
        updatedAt: nowIso,
      };
      this.jobsById.set(jobId, updated);
      return updated;
    }

    const updated: JobRecord = {
      ...job,
      status: kind === "transient" ? "dead_letter" : "failed",
      lastError: errorMessage,
      updatedAt: nowIso,
    };
    this.jobsById.set(jobId, updated);
    return updated;
  }

  list(): JobRecord[] {
    return Array.from(this.jobsById.values());
  }

  stats(): QueueStats {
    let pending = 0;
    let running = 0;
    let completed = 0;
    let failed = 0;
    let deadLetter = 0;
    for (const job of this.jobsById.values()) {
      if (job.status === "pending") pending += 1;
      else if (job.status === "running") running += 1;
      else if (job.status === "completed") completed += 1;
      else if (job.status === "failed") failed += 1;
      else if (job.status === "dead_letter") deadLetter += 1;
    }
    return { pending, running, completed, failed, deadLetter };
  }
}
