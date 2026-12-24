/**
 * Knowledge-base text chunking and deterministic human-handoff summary helpers.
 * Adapted from MIT-licensed ArnasDon/wacrm (Copyright (c) 2026 Arnas Donauskas).
 */

const DEFAULT_MAX_CHARS = 1200;
const MAX_QUOTE_LEN = 160;

export interface HandoffMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

/**
 * Splits a pasted or uploaded document into paragraph-aware passages capped at `maxChars`.
 * Pure and deterministic so chunk counts stay stable across re-ingests.
 */
export function chunkKnowledgeText(
  content: string,
  opts: { maxChars?: number } = {}
): string[] {
  const maxChars = opts.maxChars ?? DEFAULT_MAX_CHARS;
  const text = content.replace(/\r\n/g, "\n").trim();
  if (!text) return [];

  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  const flush = () => {
    const trimmed = current.trim();
    if (trimmed) chunks.push(trimmed);
    current = "";
  };

  for (const para of paragraphs) {
    if (para.length > maxChars) {
      flush();
      for (let i = 0; i < para.length; i += maxChars) {
        const slice = para.slice(i, i + maxChars).trim();
        if (slice) chunks.push(slice);
      }
      continue;
    }
    if (current && current.length + 2 + para.length > maxChars) {
      flush();
    }
    current = current ? `${current}\n\n${para}` : para;
  }
  flush();

  return chunks;
}

/**
 * Builds a concise one-line internal note when the AI assistant hands a thread
 * over to a human agent (zero extra LLM calls).
 */
export function buildHumanHandoffSummary(args: {
  messages: HandoffMessage[];
  replyCount: number;
}): string {
  const { messages, replyCount } = args;
  const lastCustomer = [...messages]
    .reverse()
    .find((m) => m.role === "user" && m.content.trim());

  const replyLabel = replyCount === 1 ? "1 reply" : `${replyCount} replies`;
  const base = `AI assistant handed off after ${replyLabel}.`;
  if (!lastCustomer) return base;

  const collapsed = lastCustomer.content.trim().replace(/\s+/g, " ");
  const quote =
    collapsed.length <= MAX_QUOTE_LEN
      ? collapsed
      : `${collapsed.slice(0, MAX_QUOTE_LEN - 1).trimEnd()}…`;

  return `${base} Last customer message: "${quote}"`;
}
