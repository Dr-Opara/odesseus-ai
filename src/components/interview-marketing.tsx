import Link from "next/link";
import OdesseusWordmark from "@/components/odesseus-wordmark";
import styles from "./interview-marketing.module.css";

const steps = [
  ["01", "Create your workspace", "Add the role, job description and your resume so the assistant has relevant context."],
  ["02", "Open Odesseus Live", "Launch the Windows companion from your interview workspace and choose your audio source."],
  ["03", "Interview with confidence", "Get real-time guidance grounded in your own experience, in interviews where assistance is permitted."],
] as const;

export function InterviewHeader() {
  return <header className={styles.header}>
    <OdesseusWordmark href="/" size="md" />
    <nav aria-label="Main navigation" className={styles.nav}>
      <Link href="/#how-it-works">How it works</Link>
      <Link href="/pricing">Pricing</Link>
      <Link href="/#windows">Windows app</Link>
    </nav>
    <div className={styles.actions}>
      <Link className={styles.signIn} href="/login">Sign in</Link>
      <Link className={styles.primary} href="/signup">Get started</Link>
    </div>
  </header>;
}

export function InterviewFooter() {
  return <footer className={styles.footer}>
    <div><OdesseusWordmark href="/" size="md" /><p>AI interview assistance. Built around you.</p></div>
    <nav aria-label="Footer navigation">
      <Link href="/#how-it-works">How it works</Link>
      <Link href="/pricing">Pricing</Link>
      <Link href="/#windows">Windows app</Link>
      <Link href="/privacy">Privacy</Link>
      <Link href="/terms">Terms</Link>
      <Link href="/support">Support</Link>
    </nav>
  </footer>;
}

export function InterviewPricing() {
  return <section className={styles.pricing} aria-labelledby="plans-heading">
    <span className={styles.eyebrow}>SIMPLE PRICING</span>
    <h2 id="plans-heading">Two ways to interview.</h2>
    <p>Pay for one interview or choose ongoing access. Both plans include the interview workspace and Odesseus Live.</p>
    <div className={styles.planGrid}>
      <article className={styles.plan}>
        <h3>Single interview</h3>
        <div className={styles.price}>$19.99 <span>/ interview</span></div>
        <p>For your next interview, without a subscription.</p>
        <ul><li>60 minutes of live assistance</li><li>Resume and role-based context</li><li>Windows desktop companion</li><li>One-time payment</li></ul>
        <Link className={styles.secondary} href="/pricing/go?action=interview&plan=single">Get started with a single interview</Link>
      </article>
      <article className={styles.featuredPlan}>
        <h3>Monthly unlimited</h3>
        <div className={styles.price}>$149 <span>/ month</span></div>
        <p>For ongoing interviews and multiple rounds.</p>
        <ul><li>Unlimited interview minutes</li><li>Resume and role-based context</li><li>Windows desktop companion</li><li>Monthly subscription</li></ul>
        <Link className={styles.primary} href="/pricing/go?action=interview&plan=monthly">Get started with monthly access</Link>
      </article>
    </div>
    <p className={styles.note}>Preview: new plan checkout is not enabled yet. Plan selection does not charge your account.</p>
  </section>;
}

function LiveIllustration() {
  return <div className={styles.livePreview} aria-label="Illustrative Odesseus Live interface">
    <div className={styles.liveTop}><strong>Odesseus Live</strong><span><i /> Live guidance</span></div>
    <div className={styles.liveBody}>
      <div className={styles.context}><span>INTERVIEW CONTEXT</span><strong>Software engineer</strong><small>Resume + job description</small></div>
      <div className={styles.question}><span>INTERVIEWER QUESTION</span><p>Tell me about a challenging project you worked on.</p></div>
      <div className={styles.answer}><span>GUIDANCE</span><p>Describe a relevant project from your experience.</p><ul><li>Explain the challenge and your role.</li><li>Highlight the decisions you made.</li><li>Share the result, using verified details.</li></ul></div>
    </div>
    <div className={styles.liveBottom}><span>Illustrative interface</span><span>You're always the speaker.</span></div>
  </div>;
}

export function InterviewLanding() {
  return <main className={styles.site}>
    <div className={styles.wrap}>
      <InterviewHeader />
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}>ODESSEUS INTERVIEW ASSISTANT</span>
          <h1>Your next interview.<br /><em>Handled with confidence.</em></h1>
          <p>Real-time AI guidance, built around your experience and the job you're interviewing for. Stay focused on the conversation while Odesseus helps you organize your thoughts.</p>
          <div className={styles.heroActions}><Link className={styles.primary} href="/signup">Get started</Link><Link className={styles.secondary} href="/pricing">View pricing</Link></div>
          <small>From $19.99 per interview · Windows desktop companion</small>
        </div>
        <LiveIllustration />
      </section>
      <section id="how-it-works" className={styles.steps}>
        <span className={styles.eyebrow}>HOW IT WORKS</span>
        <h2>From workspace to live interview.</h2>
        <div className={styles.stepGrid}>{steps.map(([n,title,description])=><article key={n}><span>{n}</span><h3>{title}</h3><p>{description}</p></article>)}</div>
      </section>
      <section id="windows" className={styles.windows}>
        <div><span className={styles.eyebrow}>WINDOWS DESKTOP APP</span><h2>Meet Odesseus Live.</h2><p>Open your interview workspace, then launch the companion when you're ready. You control audio capture and when the session starts or ends.</p></div>
        <Link className={styles.secondary} href="/login">Open your workspace</Link>
      </section>
      <InterviewPricing />
      <section className={styles.faq}>
        <h2>Frequently asked questions</h2>
        <details><summary>Do I need a subscription?</summary><p>No. A single interview costs $19.99 and includes 60 minutes of live assistance. Monthly access costs $149.</p></details>
        <details><summary>Does Odesseus speak on my behalf?</summary><p>No. Odesseus provides on-screen guidance. You remain the speaker and should use the assistant only where interview rules allow it.</p></details>
        <details><summary>What information should I add to my workspace?</summary><p>Add your resume and the job description so guidance can reflect your real experience and the role.</p></details>
      </section>
      <InterviewFooter />
    </div>
  </main>;
}

export function InterviewPricingPage() {
  return <main className={styles.site}><div className={styles.wrap}><InterviewHeader /><InterviewPricing /><InterviewFooter /></div></main>;
}
