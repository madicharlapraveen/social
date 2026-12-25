import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Globe2,
  Layers,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { PlatformIcon } from "@/components/platform-icon";
import { PLAN_CATALOG, type PlanId } from "@social/core";
import { getAdminFirestore } from "@/lib/firebase-admin";
import {
  DEFAULT_SITE_SETTINGS,
  type SiteSettingsPayload,
} from "@/lib/site-settings-shared";

export const dynamic = "force-dynamic";

const PLAN_ORDER: PlanId[] = ["starter", "growth", "business", "agency"];

async function loadSiteSettings(): Promise<SiteSettingsPayload> {
  const db = getAdminFirestore();
  if (!db) return DEFAULT_SITE_SETTINGS;
  try {
    const snap = await db.collection("platformConfig").doc("siteSettings").get();
    if (!snap.exists) return DEFAULT_SITE_SETTINGS;
    return { ...DEFAULT_SITE_SETTINGS, ...snap.data() } as SiteSettingsPayload;
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export default async function WelcomePage() {
  const siteSettings = await loadSiteSettings();
  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#e1268c_0%,#6b46f2_60%,#3b82f6_100%)] text-white shadow-sm">
              <Layers className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <div className="text-[15px] font-semibold text-[var(--text-primary)]">Social</div>
              <div className="text-[10.5px] text-[var(--text-muted)]">by Aispace</div>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-[13px] font-medium text-[var(--text-secondary)] md:flex">
            <a href="#how-it-works" className="hover:text-[var(--text-primary)]">How it works</a>
            <a href="#comment-to-dm" className="hover:text-[var(--text-primary)]">Comment to DM</a>
            <a href="#guardrails" className="hover:text-[var(--text-primary)]">Safety</a>
            <a href="#pricing" className="hover:text-[var(--text-primary)]">Pricing</a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="rounded-xl px-3.5 py-2 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Log in
            </Link>
            <Link
              href="/dashboard"
              className="brand-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[13px] font-medium text-white"
            >
              <span>Start free</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        {/* Hero */}
        <section className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/90 px-3.5 py-1 text-[12px] font-medium text-[var(--accent-indigo)]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Official Meta API ready · WhatsApp & Instagram AI</span>
          </div>

          <h1 className="mt-5 text-[36px] font-semibold leading-[1.12] tracking-tight text-[var(--text-primary)] sm:text-[52px]">
            Your AI agent for WhatsApp & Instagram replies
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-[16px] leading-relaxed text-[var(--text-secondary)] sm:text-[17.5px]">
            Turn every Instagram comment and WhatsApp enquiry into a qualified lead. Replies in English, Hindi, Hinglish, or Telugu using only your approved business facts — and asks you before giving discounts or handling sensitive cases.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/dashboard"
              className="brand-gradient-btn inline-flex h-11 items-center gap-2 rounded-xl px-6 text-[14px] font-medium text-white"
            >
              <span>Start 4-step setup</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-black/[0.1] bg-white/85 px-6 text-[14px] font-medium text-[var(--text-primary)] hover:bg-white"
            >
              <span>Preview workspace</span>
            </Link>
          </div>
        </section>

        {/* Live Comment-to-DM Flow Preview */}
        <section id="comment-to-dm" className="mt-16 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="glass-card rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2 text-[12px] font-medium text-[var(--text-muted)]">
              <PlatformIcon platform="Instagram" className="h-4 w-4" />
              <span>1. Customer comments on Reel</span>
            </div>
            <div className="rounded-xl border border-black/[0.06] bg-white/90 p-3.5 text-[13.5px] text-slate-900">
              <div className="text-[11.5px] font-semibold text-slate-500">@ananya_reddy</div>
              <p className="mt-1">&ldquo;PRICE — do you have Saturday morning slots?&rdquo;</p>
            </div>
            <div className="mt-3 text-[11.5px] text-[var(--text-muted)]">
              Verified webhook signature + dedupe key prevents duplicate triggers.
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5 ring-1 ring-[var(--accent-indigo)]/25">
            <div className="mb-3 flex items-center gap-2 text-[12px] font-medium text-[var(--accent-indigo)]">
              <MessageCircle className="h-4 w-4" />
              <span>2. Public reply + Private DM</span>
            </div>
            <div className="space-y-2">
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/75 p-3 text-[12.5px] text-indigo-950">
                <strong>Public reply:</strong> Sent details to your DM!
              </div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/75 p-3 text-[12.5px] text-emerald-950">
                <strong>Private DM:</strong> Hi! Share your preferred day and we&apos;ll confirm available timings from our schedule.
              </div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2 text-[12px] font-medium text-emerald-700">
              <Users className="h-4 w-4" />
              <span>3. Saved as CRM Lead</span>
            </div>
            <div className="rounded-xl border border-black/[0.06] bg-white/90 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[13.5px] font-semibold text-slate-900">Ananya Reddy</span>
                <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10.5px] font-medium text-blue-700">
                  New Lead
                </span>
              </div>
              <div className="mt-1 text-[12px] text-slate-600">
                Source: Instagram comment · Keyword: PRICE
              </div>
              <div className="mt-1 text-[11.5px] text-slate-500">
                Enquiry: Saturday morning slots
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mt-20">
          <div className="text-center">
            <h2 className="text-[26px] font-semibold tracking-tight text-[var(--text-primary)]">
              Up and running in 4 short steps
            </h2>
            <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
              No coding, no scraping, no sharing social media passwords.
            </p>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { step: "01", title: "Teach it your business", desc: "Add your website, price list, timings, and approved facts." },
              { step: "02", title: "Connect channels", desc: "Official Meta OAuth for WhatsApp Business and Instagram Professional." },
              { step: "03", title: "Run a test drive", desc: "Simulate customer comments, refunds, and Hindi/Telugu replies safely." },
              { step: "04", title: "Switch on with guardrails", desc: "Choose Suggest only, Approval required, or Controlled auto mode." },
            ].map((item) => (
              <div key={item.step} className="glass-card rounded-2xl p-5">
                <span className="font-mono text-[12px] font-semibold text-[var(--accent-indigo)]">
                  {item.step}
                </span>
                <h3 className="mt-2 text-[15px] font-semibold text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Instagram Comment-to-DM Factors & Safety Guardrails */}
        <section id="guardrails" className="mt-20 glass-panel rounded-3xl p-6 sm:p-10">
          <div className="max-w-2xl">
            <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
              Built with every Instagram Comment-to-DM safeguard
            </h2>
            <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
              Protects your brand reputation and keeps accounts compliant with Meta policies.
            </p>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Zap, title: "Keyword matching", desc: "Exact, contains, phrase, or all-keyword triggers with exclude terms." },
              { icon: Clock, title: "Cooldowns & daily caps", desc: "Never spams the same customer twice or exceeds safe daily limits." },
              { icon: ShieldCheck, title: "Human escalation", desc: "Complaints, refunds, legal, and medical questions pause AI immediately." },
              { icon: Globe2, title: "English, Hindi & Telugu", desc: "Grounded replies that only cite your approved business facts." },
              { icon: CheckCircle2, title: "Opt-out suppression", desc: "Respects customer opt-outs and 24-hour WhatsApp messaging windows." },
              { icon: Layers, title: "Multi-tenant isolation", desc: "Strict Firebase Auth + Firestore Security Rules per business." },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="glass-card rounded-2xl p-4">
                  <Icon className="h-4.5 w-4.5 text-[var(--accent-indigo)]" />
                  <div className="mt-2.5 text-[14px] font-semibold text-[var(--text-primary)]">
                    {feat.title}
                  </div>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mt-20">
          <div className="text-center">
            <h2 className="text-[26px] font-semibold tracking-tight text-[var(--text-primary)]">
              Simple pilot plans
            </h2>
            <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
              Pilot pricing hypotheses — start free with setup, scale by usage.
            </p>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PLAN_ORDER.map((id) => {
              const plan = PLAN_CATALOG[id];
              return (
                <div
                  key={plan.id}
                  className={`glass-card flex flex-col justify-between rounded-2xl p-5 ${
                    plan.id === "growth" ? "ring-1 ring-[var(--accent-indigo)]/40" : ""
                  }`}
                >
                  <div>
                    <div className="text-[14px] font-semibold text-[var(--text-primary)]">{plan.name}</div>
                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-[28px] font-semibold text-[var(--text-primary)] tabular-nums">
                        ₹{plan.monthlyPriceInr.toLocaleString("en-IN")}
                      </span>
                      <span className="text-[12px] text-[var(--text-muted)]">/month</span>
                    </div>
                    <ul className="mt-4 space-y-1.5 text-[12.5px] text-[var(--text-secondary)]">
                      <li>{plan.maxBrands} brand{plan.maxBrands > 1 ? "s" : ""}</li>
                      <li>{plan.maxSocialAccounts} connected channels</li>
                      <li>{plan.monthlyAiCredits} AI replies / month</li>
                      <li>{plan.storageQuotaGb} GB media storage</li>
                    </ul>
                  </div>
                  <Link
                    href="/dashboard"
                    className={`mt-5 inline-flex h-9 items-center justify-center rounded-xl text-[12.5px] font-medium ${
                      plan.id === "growth"
                        ? "brand-gradient-btn text-white"
                        : "border border-black/[0.1] bg-white text-slate-800 hover:bg-slate-50"
                    }`}
                  >
                    Get started
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* Testimonials (managed in /superadmin -> Site & Reviews) */}
        <section id="reviews" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="text-center">
            <h2 className="text-[26px] font-semibold tracking-tight text-[var(--text-primary)]">
              {siteSettings.testimonialsTitle}
            </h2>
            <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
              {siteSettings.testimonialsSubtitle}
            </p>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {siteSettings.testimonials.map((item, idx) => (
              <div key={idx} className="glass-card flex flex-col justify-between rounded-2xl p-5">
                <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                  &ldquo;{item.reviewText}&rdquo;
                </p>
                <div className="mt-4 border-t border-black/[0.06] pt-3">
                  <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                    {item.clientName}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-muted)]">{item.roleCompany}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-black/[0.06] py-8 text-center text-[12px] text-[var(--text-muted)]">
        Social by Aispace · Official Meta APIs only · Planned domain: social.aispace.co.in
      </footer>
    </div>
  );
}
