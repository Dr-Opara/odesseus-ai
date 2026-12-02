import MarketingNav from "@/components/marketing-nav";
import MarketingFooter from "@/components/marketing-footer";
import FaqAccordion from "@/components/faq-accordion";

export const FAQ_ITEMS = [
  ["Do I need a subscription?", "No. A single interview costs $19.99 and includes 60 minutes of live assistance. Monthly access is $149 for unlimited interview minutes. Both include the interview workspace and the Windows desktop companion."],
  ["Does Odesseus speak on my behalf?", "No. Odesseus shows on-screen guidance grounded in your resume and the job description. You remain the speaker, and you should use the assistant only where the interview's rules allow it."],
  ["Can I use Odesseus for coding interviews?", "Live Coding is a planned feature for interviews where AI assistance is permitted. It is not available yet, and we won't advertise it as operational until it has been verified."],
  ["Which meeting platforms does Odesseus work with?", "Zoom, Microsoft Teams, Google Meet and Cisco Webex are our Windows compatibility targets. We're verifying audio capture, screen sharing and connection stability on each before claiming full support."],
  ["Can others see Odesseus when I share my screen?", "That depends on your sharing selection and meeting software. Check your sharing preview before an interview. Odesseus does not guarantee invisibility and will not help you bypass an interviewer's monitoring or rules."],
  ["What should I add to my interview workspace?", "Your resume and the job description, so the guidance you see reflects your real experience and the role you're interviewing for."],
  ["Does Odesseus require microphone or audio access?", "Yes — you explicitly start and stop audio capture, and Odesseus asks for the permission it needs before transcription begins."],
  ["How do I cancel or manage billing?", "Manage your subscription or view past charges from your account billing settings at any time."],
] as const;

export default function FaqPage() {
  return (
    <>
      <main className="figma-site figma-soft-page odesseus-desktop-only">
        <div className="figma-page-wrap">
          <MarketingNav />
          <section className="figma-page-hero">
            <span className="figma-eyebrow">FAQ</span>
            <h1>Quick answers about Odesseus.ai.</h1>
          </section>
          <FaqAccordion items={FAQ_ITEMS} variant="desktop" />
        </div>
        <MarketingFooter />
      </main>

      <FaqAccordion items={FAQ_ITEMS} variant="mobile" />
    </>
  );
}
