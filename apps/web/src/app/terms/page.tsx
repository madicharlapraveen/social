import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service — Social by Aispace",
  description: "Terms of Service for Social by Aispace (social.aispace.co.in).",
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-6 py-12 text-slate-800">
      <div>
        <p className="text-[12px] font-semibold tracking-wider text-[#2563eb] uppercase">
          Social by Aispace
        </p>
        <h1 className="mt-1 text-[28px] font-semibold tracking-tight text-slate-900">
          Terms of Service
        </h1>
        <p className="mt-1 text-[13px] text-slate-500">
          Last updated: December 2026 · https://social.aispace.co.in
        </p>
      </div>

      <section className="space-y-3 text-[14px] leading-relaxed">
        <h2 className="text-[17px] font-semibold text-slate-900">1. Acceptable Use</h2>
        <p>
          You agree to use Social by Aispace only with WhatsApp Business, Instagram, and Facebook
          accounts you own or are authorized to manage, and to comply with Meta Platform Terms,
          WhatsApp Business Messaging Policy, and applicable anti-spam regulations.
        </p>
      </section>

      <section className="space-y-3 text-[14px] leading-relaxed">
        <h2 className="text-[17px] font-semibold text-slate-900">2. AI Replies & Responsibility</h2>
        <p>
          Automated replies are generated from the knowledge documents, catalog items, and rules
          you configure. You remain responsible for reviewing business pricing, policies, and
          regulated advice (such as medical or legal claims).
        </p>
      </section>

      <section className="space-y-3 text-[14px] leading-relaxed">
        <h2 className="text-[17px] font-semibold text-slate-900">3. Credits & Billing</h2>
        <p>
          Top-up credits do not expire and are deducted per AI-generated reply as displayed in the
          Credits dashboard. Failed deliveries are refunded automatically.
        </p>
      </section>
    </main>
  );
}
