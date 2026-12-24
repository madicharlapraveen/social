import { chunkKnowledgeText } from "@social/core";

export interface GroundedReplyInput {
  businessName: string;
  channel: "WhatsApp" | "Instagram" | "Facebook";
  customerMessage: string;
  knowledgeTexts?: string[];
  catalogSummary?: string[];
  ruleSummary?: string[];
  recentHistory?: Array<{ role: "customer" | "agent"; text: string }>;
}

export interface GroundedReplyResult {
  usedLlm: boolean;
  provider: "gemini-3.5-flash-lite" | "openai-gpt-4o-mini" | "local_template";
  replyText: string;
  shouldEscalateHuman: boolean;
  error?: string;
}

function buildSystemPrompt(input: GroundedReplyInput): string {
  const passages = (input.knowledgeTexts ?? [])
    .flatMap((doc) => chunkKnowledgeText(doc, { maxChars: 600 }))
    .slice(0, 8);

  const knowledgeBlock =
    passages.length > 0 ? passages.join("\n---\n") : "No custom knowledge documents uploaded yet.";
  const catalogBlock =
    (input.catalogSummary ?? []).length > 0
      ? input.catalogSummary!.slice(0, 20).join("\n")
      : "No catalog items listed yet.";
  const rulesBlock =
    (input.ruleSummary ?? []).length > 0
      ? input.ruleSummary!.slice(0, 10).join("\n")
      : "Be warm, concise, and escalate medical/refund/complaint topics to a human.";

  return [
    `You are the customer assistant for "${input.businessName}" replying on ${input.channel}.`,
    "LANGUAGE RULE: Reply in the SAME language and script as the customer's message (Telugu, Tenglish, Hindi, Hinglish, Tamil, Kannada, Malayalam, or English).",
    "GROUNDING RULE: Only state prices, timings, stock, and policies from the Catalog and Knowledge below. Never invent prices or medical/legal advice. If unsure, say a team member will confirm shortly.",
    "FORMAT: Keep replies natural, polite, and concise (2-4 short sentences suitable for WhatsApp/Instagram).",
    "",
    "KNOWLEDGE:",
    knowledgeBlock,
    "",
    "CATALOG:",
    catalogBlock,
    "",
    "OPERATING RULES:",
    rulesBlock,
  ].join("\n");
}

async function callGeminiFlash(
  apiKey: string,
  systemPrompt: string,
  customerMessage: string,
  history: Array<{ role: "customer" | "agent"; text: string }>
): Promise<string | null> {
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const contents = [
    ...history.slice(-6).map((m) => ({
      role: m.role === "customer" ? "user" : "model",
      parts: [{ text: m.text }],
    })),
    { role: "user", parts: [{ text: customerMessage }] },
  ];

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 320,
        },
      }),
    }
  );

  if (!res.ok) return null;
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
}

async function callOpenAiFallback(
  apiKey: string,
  systemPrompt: string,
  customerMessage: string,
  history: Array<{ role: "customer" | "agent"; text: string }>
): Promise<string | null> {
  const model = process.env.OPENAI_CHAT_MODEL?.trim() || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      max_tokens: 320,
      messages: [
        { role: "system", content: systemPrompt },
        ...history.slice(-6).map((m) => ({
          role: m.role === "customer" ? ("user" as const) : ("assistant" as const),
          content: m.text,
        })),
        { role: "user", content: customerMessage },
      ],
    }),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || null;
}

/**
 * Generates a multilingual (Telugu, Tenglish, Hindi, Hinglish, English, etc.)
 * customer reply using Gemini 2.5 Flash primary + OpenAI fallback.
 */
export async function generateGroundedCustomerReply(
  input: GroundedReplyInput
): Promise<GroundedReplyResult> {
  const systemPrompt = buildSystemPrompt(input);
  const history = input.recentHistory ?? [];
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();

  if (geminiKey) {
    try {
      const text = await callGeminiFlash(
        geminiKey,
        systemPrompt,
        input.customerMessage,
        history
      );
      if (text) {
        return {
          usedLlm: true,
          provider: "gemini-3.5-flash-lite",
          replyText: text,
          shouldEscalateHuman: false,
        };
      }
    } catch {
      // Fall through cleanly to OpenAI fallback
    }
  }

  if (openAiKey) {
    try {
      const text = await callOpenAiFallback(
        openAiKey,
        systemPrompt,
        input.customerMessage,
        history
      );
      if (text) {
        return {
          usedLlm: true,
          provider: "openai-gpt-4o-mini",
          replyText: text,
          shouldEscalateHuman: false,
        };
      }
    } catch {
      // Fall through to honest local template
    }
  }

  return {
    usedLlm: false,
    provider: "local_template",
    replyText: `Thanks for messaging ${input.businessName} on ${input.channel}. Our team will confirm your details shortly.`,
    shouldEscalateHuman: false,
    error: "Add GEMINI_API_KEY (recommended for Telugu/Indian languages) or OPENAI_API_KEY in apps/web/.env.local.",
  };
}
