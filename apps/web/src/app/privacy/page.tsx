import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — Social by Aispace",
  description: "Privacy Policy for Social by Aispace (social.aispace.co.in).",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-6 py-12 text-slate-800">
      <div>
        <p className="text-[12px] font-semibold tracking-wider text-[#2563eb] uppercase">
          Social by Aispace
        </p>
        <h1 className="mt-1 text-[28px] font-semibold tracking-tight text-slate-900">
          Privacy Policy
        </h1>
        <p className="mt-1 text-[13px] text-slate-500">
          Last updated: December 2026 · https://social.aispace.co.in
        </p>
      </div>

      <section className="space-y-3 text-[14px] leading-relaxed">
        <h2 className="text-[17px] font-semibold text-slate-900">1. Information We Collect</h2>
        <p>
          When you sign in to Social by Aispace or connect a WhatsApp Business, Instagram
          Professional, or Facebook Page account, we store your workspace profile, encrypted
          OAuth tokens, configured automation rules, product catalog, knowledge documents, and
          inbound/outbound conversation threads strictly for operating your workspace.
        </p>
      </section>

      <section className="space-y-3 text-[14px] leading-relaxed">
        <h2 className="text-[17px] font-semibold text-slate-900">2. How We Use Data</h2>
        <p>
          Connected channel messages and comments are processed solely to display your unified
          inbox, evaluate your configured automation rules, generate grounded replies from your
          catalog and knowledge base, and create CRM leads or orders inside your workspace. We
          never sell customer data to third parties.
        </p>
      </section>

      <section className="space-y-3 text-[14px] leading-relaxed">
        <h2 className="text-[17px] font-semibold text-slate-900">3. Data Deletion & Contact</h2>
        <p>
          You can disconnect any channel or request complete deletion of your workspace and Meta
          platform data at any time from Settings or by emailing{" "}
          <a href="mailto:madicharlapraveen@gmail.com" className="text-[#2563eb] underline">
            madicharlapraveen@gmail.com
          </a>
          . Automated Meta deletion callbacks are handled at{" "}
          <code className="font-mono text-[12.5px]">/api/meta/data-deletion</code>.
        </p>
      </section>
    </main>
  );
}
