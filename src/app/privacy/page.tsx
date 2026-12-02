import Link from "next/link";
import MobileScreen from "@/components/mobile/mobile-screen";

const SECTIONS = [
  ["1. Information we collect", "Depending on the features you use, Odesseus.ai may process account information, uploaded resumes and documents, job descriptions you provide for interview context, live audio you explicitly choose to capture during an Odesseus Live session and its transcript, interview-preparation and post-interview content, billing information handled through payment providers, and technical information needed to operate and secure the service."],
  ["2. Audio capture and transcription", "Odesseus Live only captures audio after you explicitly start a session and, where applicable, confirm you have the authorization needed to record or transcribe your call. You control when capture starts and stops. Transcripts and related session data are used to generate real-time guidance and are retained as described in Data retention below."],
  ["3. How information is used", "We use information to operate accounts, generate real-time interview guidance grounded in your resume and the job description, maintain your interview and session history, process payments, prevent abuse, and improve the product."],
  ["4. AI processing", "Information relevant to an AI-assisted feature — including live transcript content during an Odesseus Live session — may be sent to configured AI service providers to generate the requested guidance or analysis. We limit the information sent to what is reasonably necessary for that feature."],
  ["5. Service providers", "We may use infrastructure, authentication, database, payment, analytics, communications, security, and AI providers to operate Odesseus.ai. Those providers process information subject to their contractual and legal obligations."],
  ["6. Data retention", "We retain information for as long as reasonably needed to provide the service, maintain records requested by you, satisfy legal obligations, resolve disputes, and protect the platform. Retention may vary by data type and account status."],
  ["7. Security", "We use administrative, technical, and organizational safeguards designed to protect information. No online service can guarantee absolute security."],
  ["8. Your choices", "You may update eligible account information, manage certain preferences and notifications, and request available account or data actions through product settings or support."],
  ["9. Changes to this policy", "We may update this Privacy Policy as the service evolves. Material changes will be reflected by an updated effective date and, where appropriate, additional notice."],
  ["10. Contact", "Privacy questions may be submitted through Odesseus.ai support."],
] as const;

export default function PrivacyPage() {
  return (
    <>
      <main className="legal-page-shell odesseus-desktop-only">
        <div className="legal-page-card">
          <Link href="/" className="legal-back-link">← Odesseus.ai</Link>
          <p className="legal-kicker">LEGAL</p>
          <h1>Privacy Policy</h1>
          <p className="legal-updated">Last updated: December 2, 2026</p>
          {SECTIONS.map(([title, body]) => (
            <section key={title}>
              <h2>{title}</h2>
              <p>{body}</p>
            </section>
          ))}
        </div>
      </main>

      <MobileScreen index="24" title="Privacy Policy" lead="A clear view of how Odesseus uses data.">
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
