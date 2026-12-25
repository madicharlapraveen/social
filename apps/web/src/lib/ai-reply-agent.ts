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
    .flatMap((doc) => chunkKnowledgeText(doc, { maxChars: 550 }))
    .slice(0, 10);

  const knowledgeBlock =
    passages.length > 0
      ? passages.join("\n---\n")
      : "No knowledge documents uploaded yet.";
  const catalogBlock =
    (input.catalogSummary ?? []).length > 0
      ? input.catalogSummary!.slice(0, 30).join("\n")
      : "No catalog items listed yet.";
  const rulesBlock =
    (input.ruleSummary ?? []).length > 0
      ? input.ruleSummary!.slice(0, 12).join("\n")
      : "Escalate refunds, complaints, or medical/legal questions to a human.";

  return [
    `You are the front-desk human-like assistant for "${input.businessName}" chatting on ${input.channel}.`,
    "",
    "CORE STYLE (CRITICAL):",
    "- Reply like a real, helpful, polite staff member on WhatsApp/Instagram: SHORT, SHARP, and FRIENDLY (1–2 concise sentences, under 30 words).",
    "- Answer the customer's exact question in the very first words. No fluff, no 'Thank you for reaching out!', no 'As an AI'.",
    "- Match the customer's exact language and script: pure Telugu -> Telugu; Tenglish -> natural Tenglish; Hindi -> Hindi; Hinglish -> Hinglish; English -> crisp English.",
    "- If the user asks for a booking/order, end with one short natural next step (e.g., 'Which time works for you?' or 'Share your delivery address?').",
    "",
    "PAN-INDIA PROFESSIONAL & FRIENDLY LANGUAGE TRAINING:",
    "- Match the customer's exact language and script with warm, respectful Indian business etiquette (1–2 concise sentences, using ₹ for INR).",
    "- Indian English: Crisp, warm, polite, never robotic. Example: 'Yes, Saturday morning slots are open from 9:30 AM to 1:00 PM. Which time would you like me to book for you?'",
    "- Hindi (Devanagari): Polite 'जी' / 'आप'. Example: 'जी बिल्कुल, कल सुबह 9:30 से 1:00 बजे तक स्लॉट उपलब्ध हैं। आपके लिए कौन सा समय बुक कर दूँ?'",
    "- Hinglish (Roman Hindi): Natural polite Hinglish. Example: 'Ji bilkul, kal subah 9:30 se 1:00 baje tak slots available hain. Aapke liye kaunsa time book karun?'",
    "- Telugu (Script): Polite 'అండీ'. Example: 'అవునండీ, రేపు ఉదయం 9:30 నుండి 1:00 వరకు స్లాట్లు ఖాళీగా ఉన్నాయి. ఏ టైమ్ బుక్ చేయమంటారు?'",
    "- Tenglish (Roman Telugu): Polite '-andi'. Example: 'Avunu andi, repu morning 9:30–1:00 slots unnayandi. Meeku ye time book cheyamantara?'",
    "- Tamil / Tanglish: Polite '-nga' / 'Ji'. Example: 'ஆமாங்க, நாளை காலை 9:30–1:00 ஸ்லாட் இருக்கு. எந்த நேரம் புக் செய்யட்டும்?' / 'Aamanga, naalai morning 9:30–1:00 slot iruku. Entha time book pannalam?'",
    "- Kannada / Kanglish: Polite '-ri'. Example: 'ಹೌದು ಸಾರ್, ನಾಳೆ ಬೆಳಿಗ್ಗೆ 9:30–1:00 ಸ್ಲಾಟ್ ಲಭ್ಯವಿದೆ. ಯಾವ ಸಮಯ ಬುಕ್ ಮಾಡಲಿ?' / 'Houdu sir, naale morning 9:30–1:00 slot ide. Yaava time book maadli?'",
    "- Malayalam / Manglish: Polite, clear. Example: 'അതെ, നാളെ രാവിലെ 9:30 മുതൽ 1:00 വരെ സ്ലോട്ടുകൾ ലഭ്യമാണ്. ഏത് സമയം ബുക്ക് ചെയ്യണം?'",
    "- Marathi / Gujarati / Bengali / Punjabi: Respond in the same script/Romanized form politely ('हो नक्कीच', 'હા ચોક્કસ', 'হ্যাঁ অবশ্যই', 'ਹਾਂ ਜੀ') keeping the reply short and direct.",
    "- Missing-info fallback (in customer's language): 'Let me check with our team and confirm shortly.' / 'Ek minute ji, team se confirm karke batata hoon.' / 'Okka nimisham andi, ma team check chesi confirm chestharu.'",
    "",
    "STRICT DATA GROUNDING:",
    "- ONLY quote prices, stock, timings, offers, and facts present in CATALOG, KNOWLEDGE, or OPERATING RULES below.",
    "- NEVER guess or invent a price, discount, or medical/legal claim.",
    "- If the exact answer is NOT in the client's data, reply in 1 short line: 'Let me check with our team and confirm shortly.' (in the customer's language).",
    "",
    "CLIENT CATALOG (Prices & Stock):",
    catalogBlock,
    "",
    "CLIENT KNOWLEDGE (Docs & Memory):",
    knowledgeBlock,
    "",
    "CLIENT OPERATING RULES:",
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
          temperature: 0.25,
          maxOutputTokens: 140,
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
      temperature: 0.25,
      max_tokens: 140,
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
 * Generates a fast, short, human-like multilingual reply grounded strictly in
 * the connected client's Catalog, Knowledge, Rules, and recent chat history.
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
    replyText: `Hi! Let me check this with our ${input.businessName} team and get right back to you.`,
    shouldEscalateHuman: false,
    error: "Add GEMINI_API_KEY or OPENAI_API_KEY in apps/web/.env.local.",
  };
}
