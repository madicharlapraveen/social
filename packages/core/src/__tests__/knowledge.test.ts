import assert from "node:assert/strict";
import test from "node:test";
import { buildHumanHandoffSummary, chunkKnowledgeText } from "../knowledge.js";

test("chunkKnowledgeText splits paragraphs cleanly within maxChars", () => {
  const doc = "First FAQ paragraph.\n\nSecond FAQ paragraph.\n\nThird FAQ paragraph.";
  const chunks = chunkKnowledgeText(doc, { maxChars: 45 });
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0], "First FAQ paragraph.\n\nSecond FAQ paragraph.");
  assert.equal(chunks[1], "Third FAQ paragraph.");
});

test("chunkKnowledgeText hard-splits oversized single paragraphs", () => {
  const longPara = "a".repeat(250);
  const chunks = chunkKnowledgeText(longPara, { maxChars: 100 });
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0]?.length, 100);
  assert.equal(chunks[2]?.length, 50);
});

test("buildHumanHandoffSummary formats deterministic handoff note", () => {
  const summary = buildHumanHandoffSummary({
    replyCount: 2,
    messages: [
      { role: "user", content: "Hi, what is the fee?" },
      { role: "assistant", content: "Consultation is ₹500." },
      { role: "user", content: "Can I speak to a manager about a refund?" },
    ],
  });
  assert.match(summary, /after 2 replies/);
  assert.match(summary, /refund/);
});
