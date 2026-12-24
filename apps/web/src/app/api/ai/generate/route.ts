import { NextResponse } from "next/server";
import { z } from "zod";

const GenerateRequestSchema = z.object({
  brandName: z.string().min(1).max(100),
  industry: z.string().max(80).default("Business"),
  topic: z.string().min(2).max(400),
  language: z.enum(["en", "te", "hi"]).default("en"),
  kind: z.enum(["caption", "hooks", "hashtags", "reel_script"]).default("caption"),
  tone: z.string().max(80).default("Warm, clear, trustworthy"),
  approvedFacts: z.array(z.string()).max(20).default([]),
  forbiddenClaims: z.array(z.string()).max(20).default([]),
});

const PROMPT_VERSION = "v1.0-grounded";

function buildLocalTemplate(input: z.infer<typeof GenerateRequestSchema>): string {
  const { brandName, topic, language, kind, approvedFacts } = input;
  const factLine =
    approvedFacts.length > 0 ? `\n\nApproved note: ${approvedFacts[0]}` : "";

  if (language === "te") {
    if (kind === "hooks") {
      return `1. ${topic} — తెలుసుకోవాల్సిన ముఖ్య విషయాలు\n2. ${brandName} వద్ద ${topic} ఎలా పనిచేస్తుంది?\n3. ఈ వారం ${topic} కోసం మీ సందేహాలు ఇక్కడ అడగండి`;
    }
    if (kind === "hashtags") {
      return `#${brandName.replace(/\s+/g, "")} #Hyderabad #LocalBusiness #Info`;
    }
    if (kind === "reel_script") {
      return `[0-3s Hook] ${topic} గురించి ఎక్కువ మంది అడిగే ప్రశ్న ఇదే.\n[4-15s Point] ${brandName} వద్ద సులభమైన వివరాలు.\n[16-25s CTA] వివరాల కోసం కామెంట్ చేయండి లేదా DM పంపండి.${factLine}`;
    }
    return `${brandName} — ${topic}.\n\nవివరాల కోసం మాకు కామెంట్ చేయండి లేదా సందేశం పంపండి. పబ్లిష్ చేసే ముందు సమయాలు మరియు సమాచారాన్ని ధృవీకరించండి.${factLine}`;
  }

  if (language === "hi") {
    if (kind === "hooks") {
      return `1. ${topic} — जरूरी बातें जो आपको जाननी चाहिए\n2. ${brandName} में ${topic} कैसे शुरू करें?\n3. इस हफ्ते ${topic} के बारे में अपना सवाल पूछें`;
    }
    if (kind === "hashtags") {
      return `#${brandName.replace(/\s+/g, "")} #LocalBusiness #Update #Tips`;
    }
    if (kind === "reel_script") {
      return `[0-3s Hook] ${topic} के बारे में सबसे आम सवाल।\n[4-15s Point] ${brandName} की टीम से स्पष्ट जानकारी।\n[16-25s CTA] जानकारी के लिए कमेंट करें या DM भेजें।${factLine}`;
    }
    return `${brandName} — ${topic}.\n\nउपलब्ध समय और विवरण जानने के लिए कमेंट करें या हमें संदेश भेजें। पब्लिश करने से पहले सभी तथ्य जांच लें।${factLine}`;
  }

  if (kind === "hooks") {
    return `1. Thinking about ${topic}? Here is what to check first\n2. 3 quick answers from ${brandName} on ${topic}\n3. Questions about ${topic}? Drop them below`;
  }
  if (kind === "hashtags") {
    const cleanBrand = brandName.replace(/[^a-zA-Z0-9]/g, "");
    return `#${cleanBrand} #LocalBusiness #CommunityTips #CustomerCare #SocialByAispace`;
  }
  if (kind === "reel_script") {
    return `[0–3s Hook] Here is the most common question we get about ${topic}.\n[4–15s Value] Walk viewers through one clear, verified takeaway from ${brandName}.\n[16–25s CTA] Comment or send us a message to check available timings.${factLine}`;
  }
  return `${topic} at ${brandName}.\n\nHave a question or want to check available timings? Leave a comment or send us a direct message. Review all dates, pricing, and disclaimers before publishing.${factLine}`;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = GenerateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const openAiKey = process.env.OPENAI_API_KEY?.trim();

  if (!openAiKey) {
    return NextResponse.json({
      mode: "local_template",
      promptVersion: PROMPT_VERSION,
      model: "none (OPENAI_API_KEY not configured)",
      output: buildLocalTemplate(input),
      notice:
        "Generated using a grounded local template because OPENAI_API_KEY is not set. Always review facts before publishing.",
    });
  }

  const systemPrompt = [
    `You write concise, honest social media copy for ${input.brandName} (${input.industry}).`,
    `Tone: ${input.tone}. Language code: ${input.language} (en=English, te=Telugu, hi=Hindi).`,
    "NEVER invent prices, discounts, certifications, medical claims, diagnoses, testimonials, or results.",
    input.approvedFacts.length > 0
      ? `Approved facts you may cite: ${input.approvedFacts.join(" | ")}`
      : "If a specific fact is missing, keep copy general and remind the user to fill it in.",
    input.forbiddenClaims.length > 0
      ? `Forbidden words/claims: ${input.forbiddenClaims.join(", ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.5,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Generate a ${input.kind.replace("_", " ")} for: ${input.topic}` },
        ],
      }),
    });

    if (!res.ok) {
      return NextResponse.json({
        mode: "local_template",
        promptVersion: PROMPT_VERSION,
        model: "fallback",
        output: buildLocalTemplate(input),
        notice: `OpenAI API returned HTTP ${res.status}; fell back to an editable local template.`,
      });
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { total_tokens?: number };
    };
    const content = data.choices?.[0]?.message?.content?.trim() || buildLocalTemplate(input);

    return NextResponse.json({
      mode: "openai",
      promptVersion: PROMPT_VERSION,
      model: "gpt-4o-mini",
      totalTokens: data.usage?.total_tokens ?? null,
      output: content,
    });
  } catch {
    return NextResponse.json({
      mode: "local_template",
      promptVersion: PROMPT_VERSION,
      model: "fallback",
      output: buildLocalTemplate(input),
      notice: "Could not reach OpenAI API; returned an editable local template.",
    });
  }
}
