import Link from "next/link";
import MobileScreen from "@/components/mobile/mobile-screen";

const SECTIONS = [
  ["1. Using Odesseus.ai", "Odesseus.ai provides Odesseus Live real-time interview assistance, an interview workspace, and a Windows desktop companion. You are responsible for the accuracy of the information you provide, and for confirming that AI-assisted interview guidance is permitted under the rules of any interview or meeting you use it in."],
  ["2. Your account", "You must provide accurate account information and protect your login credentials. You are responsible for activity performed through your account unless prohibited by law."],
  ["3. AI-assisted features", "AI-generated guidance may contain errors or omissions. Odesseus.ai is designed to assist your judgment during a live conversation, not to answer on your behalf or replace your judgment. You remain the speaker in any interview or meeting."],
  ["4. Meeting platforms and third-party services", "Meeting platforms, interview processes, employers, and other third-party services are controlled by their respective providers. Odesseus.ai does not guarantee compatibility with every meeting platform, that use of the service is permitted by every interviewer or employer, or that using the service will result in an interview outcome or offer."],
  ["5. Pricing and billing", "Charges, credits, passes, renewals, and other paid features are displayed before purchase. Applicable taxes, currency conversion, refunds, and payment processing may depend on your market and payment provider."],
  ["6. Acceptable use", "You may not use Odesseus.ai to impersonate another person, submit materially false information, interfere with the service, violate applicable law, or abuse third-party platforms."],
  ["7. Intellectual property", "Odesseus.ai and its software, branding, and original product content are protected by applicable intellectual-property laws. You retain ownership of content you upload, subject to the permissions needed for us to operate the service."],
  ["8. Service availability", "Features may change, be added, or be discontinued. We may suspend access when reasonably necessary for security, abuse prevention, maintenance, legal compliance, or protection of the service."],
  ["9. Disclaimers and liability", "To the extent permitted by law, the service is provided without guarantees of employment outcomes. Nothing in Odesseus.ai constitutes legal, financial, immigration, or employment-law advice."],
  ["10. Contact", "Questions about these Terms may be submitted through Odesseus.ai support."],
] as const;

export default function TermsPage() {
  return (
    <>
      <main className="legal-page-shell odesseus-desktop-only">
        <div className="legal-page-card">
          <Link href="/" className="legal-back-link">← Odesseus.ai</Link>
          <p className="legal-kicker">LEGAL</p>
          <h1>Terms of Service</h1>
          <p className="legal-updated">Last updated: December 2, 2026</p>
          {SECTIONS.map(([title, body]) => (
            <section key={title}>
              <h2>{title}</h2>
              <p>{body}</p>
            </section>
          ))}
        </div>
      </main>

      <MobileScreen index="23" title="Terms of Service" lead="Effective date: December 2, 2026">
        <div className="m-legal-content">
          {SECTIONS.map(([title, body]) => (
            <div className="m-card m-legal-row" key={title}>
              <strong>{title}</strong>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </MobileScreen>
    </>
  );
}
