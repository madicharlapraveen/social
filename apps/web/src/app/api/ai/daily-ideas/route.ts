import { NextResponse } from "next/server";
import { z } from "zod";

const DailyIdeasRequestSchema = z.object({
  brandName: z.string().min(1).max(100),
  industry: z.string().max(80).default("Local business"),
  language: z.enum(["en", "te", "hi"]).default("en"),
  location: z.string().max(80).default("Hyderabad, India"),
  approvedFacts: z.array(z.string()).max(15).default([]),
});

interface DailyIdeaCard {
  id: string;
  format: "Poster" | "Reel";
  headline: string;
  caption: string;
  reelHook: string;
  sourceLabel: string;
  sourceUrl?: string;
}

function buildCalendarFallback(input: z.infer<typeof DailyIdeasRequestSchema>): DailyIdeaCard[] {
  const factLine = input.approvedFacts[0] ? ` ${input.approvedFacts[0]}.` : "";
  return [
    {
      id: `idea-1`,
      format: "Poster",
      headline: `Winter care checklist from ${input.brandName}`,
      caption: `Quick seasonal reminder from ${input.brandName} for families in ${input.location}.${factLine} Comment or send a DM to check available timings this week.`,
      reelHook: `Stop skipping this 30-second winter check at ${input.brandName}.`,
      sourceLabel: "Curated India seasonal calendar (add TAVILY_API_KEY for live web search)",
    },
    {
      id: `idea-2`,
      format: "Reel",
      headline: `1 myth vs fact in ${input.industry}`,
      caption: `Clearing up one common question our customers ask every week.${factLine} Save this post and message us your question.`,
      reelHook: `Most people get this one thing wrong about ${input.industry}.`,
      sourceLabel: "Local business evergreen library",
    },
    {
      id: `idea-3`,
      format: "Poster",
      headline: `Year-end holiday hours & booking reminder`,
      caption: `Planning a visit before New Year? Confirm your slot early with ${input.brandName}.${factLine}`,
      reelHook: `Here are our December holiday hours so you don't miss a slot.`,
      sourceLabel: "December 2026 seasonal calendar",
    },
  ];
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = DailyIdeasRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const tavilyKey = process.env.TAVILY_API_KEY?.trim();

  if (!tavilyKey) {
    return NextResponse.json({
      mode: "calendar_fallback",
      liveSearchConfigured: false,
      ideas: buildCalendarFallback(input),
      notice:
        "Live internet search is not configured yet. Add TAVILY_API_KEY in apps/web/.env.local to pull fresh daily trends with verified source links.",
      generatedAt: new Date().toISOString(),
    });
  }

  try {
    const query = `trending ${input.industry} social media content ideas ${input.location} December 2026`;
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: tavilyKey,
        query,
        search_depth: "basic",
        max_results: 3,
      }),
    });

    if (!res.ok) {
      return NextResponse.json({
        mode: "calendar_fallback",
        liveSearchConfigured: true,
        ideas: buildCalendarFallback(input),
        notice: `Tavily search returned HTTP ${res.status}; showing curated calendar ideas instead.`,
        generatedAt: new Date().toISOString(),
      });
    }

    const data = (await res.json()) as {
      results?: Array<{ title?: string; content?: string; url?: string }>;
    };
    const ideas: DailyIdeaCard[] = (data.results ?? []).slice(0, 3).map((r, i) => ({
      id: `web-${i + 1}`,
      format: i === 1 ? "Reel" : "Poster",
      headline: (r.title || `Daily idea #${i + 1}`).slice(0, 88),
      caption: `${(r.content || "").slice(0, 200).trim()}\n\nShared by ${input.brandName}. Review facts before publishing.`,
      reelHook: `Trending insight today: ${(r.title || input.industry).slice(0, 72)}`,
      sourceLabel: "Live web search (Tavily)",
      sourceUrl: r.url,
    }));

    return NextResponse.json({
      mode: "live_web_search",
      liveSearchConfigured: true,
      ideas: ideas.length > 0 ? ideas : buildCalendarFallback(input),
      generatedAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({
      mode: "calendar_fallback",
      liveSearchConfigured: true,
      ideas: buildCalendarFallback(input),
      notice: "Could not reach Tavily search; showing curated calendar ideas.",
      generatedAt: new Date().toISOString(),
    });
  }
}
