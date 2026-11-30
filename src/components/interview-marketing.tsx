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
      <Link href="/#features">Features</Link>
      <Link href="/#how-it-works">How it works</Link>
      <Link href="/pricing">Pricing</Link>
      <Link href="/#compatibility">Compatibility</Link>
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
      <Link href="/#features">Features</Link>
      <Link href="/#how-it-works">How it works</Link>
      <Link href="/pricing">Pricing</Link>
      <Link href="/#compatibility">Compatibility</Link>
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
        <ul><li>60 minutes of live assistance</li><li>Resume and role-based context</li><li>Windows desktop companion</li><li>Live Coding (planned)</li><li>One-time payment</li></ul>
        <Link className={styles.secondary} href="/pricing/go?action=interview&plan=single">Get started with a single interview</Link>
      </article>
      <article className={styles.featuredPlan}>
        <h3>Monthly unlimited</h3>
        <div className={styles.price}>$149 <span>/ month</span></div>
        <p>For ongoing interviews and multiple rounds.</p>
        <ul><li>Unlimited interview minutes</li><li>Resume and role-based context</li><li>Windows desktop companion</li><li>Live Coding (planned)</li><li>Monthly subscription</li></ul>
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
    <div className={styles.liveBottom}><span>Illustrative interface</span><span>You&apos;re always the speaker.</span></div>
  </div>;
}

const codingExample = `def has_duplicates(values):
    seen = set()
    for value in values:
        if value in seen:
            return True
        seen.add(value)
    return False`;

function LiveFeatures() {
  return <section id="features" className={styles.features} aria-labelledby="features-heading">
    <span className={styles.eyebrow}>BUILT FOR LIVE INTERVIEWS</span>
    <h2 id="features-heading">Speech, context and technical questions.</h2>
    <p>One interview workspace. Real-time guidance based on your own background and the role.</p>
    <div className={styles.featureGrid}>
      <article className={styles.featureCard}>
        <span className={styles.featureIcon} aria-hidden="true">◉</span>
        <h3>Live transcription</h3>
        <p>Turn spoken interview questions into text as the conversation unfolds, after you authorize audio capture.</p>
        <div className={styles.waveform} aria-hidden="true">{[12,24,38,18,48,32,15,42,29,52,20,36,14,28,44,20,33,14].map((height,i)=><i key={i} style={{height}} />)}</div>
        <small>Illustrative audio visualization</small>
      </article>
      <article className={styles.featureCard}>
        <span className={styles.featureIcon} aria-hidden="true">✦</span>
        <h3>Context-aware guidance</h3>
        <p>Use your resume and job description to organize relevant examples, explain your decisions and stay grounded in your real experience.</p>
        <div className={styles.guidanceSample}><small>YOUR INTERVIEW CONTEXT</small><strong>Experience · Role · Skills</strong><span>Relevant talking points, not invented qualifications.</span></div>
      </article>
    </div>
    <article id="live-coding" className={styles.codingFeature}>
      <div className={styles.codingCopy}>
        <div className={styles.featureLabel}><span className={styles.eyebrow}>LIVE CODING</span><span className={styles.planned}>Planned feature</span></div>
        <h2>Think through technical problems.</h2>
        <p>For coding and technical interviews that permit AI assistance, our planned coding mode will help you understand code you choose to provide, discuss algorithms and explain your reasoning.</p>
        <ul><li>Programming concepts and algorithm approaches</li><li>Debugging and code explanations</li><li>Time and space complexity</li><li>Edge cases and test-case suggestions</li></ul>
        <div className={styles.languages} aria-label="Planned language coverage">{["Python","JavaScript","TypeScript","Java","C++","SQL"].map(lang=><span key={lang}>{lang}</span>)}</div>
      </div>
      <div className={styles.codeWindow} aria-label="Illustrative Live Coding interface">
        <div className={styles.codeHeader}><strong>Odesseus Live · Coding</strong><span>Example</span></div>
        <div className={styles.codeProblem}><small>EXAMPLE PROBLEM</small><p>How would you detect duplicates in a list?</p></div>
        <div className={styles.codeEditor}><span>Python</span><pre><code>{codingExample}</code></pre></div>
        <div className={styles.complexity}><span>Time: O(n)</span><span>Space: O(n)</span></div>
        <p className={styles.codeExplanation}>Explain why a set makes membership checks efficient, then discuss empty inputs and repeated values.</p>
        <div className={styles.codeFooter}>Illustration of planned coding mode</div>
      </div>
    </article>
  </section>;
}

const platforms = [
  { name: "Zoom", mark: "Z", color: "#1559cf" },
  { name: "Microsoft Teams", mark: "T", color: "#5144a9" },
  { name: "Google Meet", mark: "M", color: "#087b62" },
  { name: "Cisco Webex", mark: "W", color: "#087f9b" },
] as const;

function Compatibility() {
  return <section id="compatibility" className={styles.features} aria-labelledby="compatibility-heading">
    <span className={styles.eyebrow}>MEETING PLATFORMS</span>
    <h2 id="compatibility-heading">Designed for the meetings you already use.</h2>
    <p>Our Windows companion is designed to work alongside popular video meeting applications rather than join your meeting as another participant.</p>
    <div className={styles.platformGrid}>{platforms.map(platform=><article key={platform.name}><span aria-hidden="true" style={{backgroundColor:platform.color}}>{platform.mark}</span><strong>{platform.name}</strong></article>)}</div>
    <p className={styles.note}>Target platforms for Windows compatibility testing. End-to-end audio and screen-sharing compatibility has not yet been verified for this release.</p>
  </section>;
}

function PrivacyControls() {
  return <section id="privacy-controls" className={styles.privacyPanel}>
    <span className={styles.eyebrow}>YOUR SESSION. YOUR CONTROL.</span>
    <h2>Know what you share.</h2>
    <div className={styles.privacyGrid}>
      <article><h3>No meeting bot</h3><p>Odesseus operates alongside your call. It does not join as a meeting participant or speak on your behalf.</p></article>
      <article><h3>You control audio capture</h3><p>Start and stop transcription explicitly. Obtain any required permission before capturing interview audio.</p></article>
      <article><h3>Screen-sharing awareness</h3><p>What other participants see depends on your meeting app and the screen or window you select. Review the sharing preview and close confidential content before sharing. We do not guarantee that the assistant is hidden during screen sharing.</p></article>
    </div>
  </section>;
}

export function InterviewLanding() {
  return <main className={styles.site}>
    <div className={styles.wrap}>
      <InterviewHeader />
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}>ODESSEUS INTERVIEW ASSISTANT</span>
          <h1>Your next interview.<br /><em>Handled with confidence.</em></h1>
          <p>Real-time transcription and personalized AI guidance for behavioral, professional and technical interviews. Stay focused on the conversation with Odesseus Live.</p>
          <div className={styles.heroActions}><Link className={styles.primary} href="/signup">Get started</Link><Link className={styles.secondary} href="/pricing">View pricing</Link></div>
          <small>From $19.99 per interview · Windows desktop companion</small>
        </div>
        <LiveIllustration />
      </section>
      <LiveFeatures />
      <Compatibility />
      <PrivacyControls />
      <section id="how-it-works" className={styles.steps}>
        <span className={styles.eyebrow}>HOW IT WORKS</span>
        <h2>From workspace to live interview.</h2>
        <div className={styles.stepGrid}>{steps.map(([n,title,description])=><article key={n}><span>{n}</span><h3>{title}</h3><p>{description}</p></article>)}</div>
      </section>
      <section id="windows" className={styles.windows}>
        <div><span className={styles.eyebrow}>WINDOWS DESKTOP APP</span><h2>Meet Odesseus Live.</h2><p>Open your interview workspace, then launch the companion when you&apos;re ready. You control audio capture and when the session starts or ends.</p></div>
        <Link className={styles.secondary} href="/login">Open your workspace</Link>
      </section>
      <InterviewPricing />
      <section className={styles.faq}>
        <h2>Frequently asked questions</h2>
        <details><summary>Do I need a subscription?</summary><p>No. A single interview costs $19.99 and includes 60 minutes of live assistance. Monthly access costs $149.</p></details>
        <details><summary>Does Odesseus speak on my behalf?</summary><p>No. Odesseus provides on-screen guidance. You remain the speaker and should use the assistant only where interview rules allow it.</p></details>
        <details><summary>Can I use Odesseus for coding interviews?</summary><p>Live Coding is planned for interviews where AI assistance is permitted. The feature is not available in this preview.</p></details>
        <details><summary>Which meeting platforms will Odesseus support?</summary><p>Zoom, Microsoft Teams, Google Meet and Cisco Webex are our initial Windows testing targets. We will confirm platform compatibility after testing.</p></details>
        <details><summary>Can others see Odesseus when I share my screen?</summary><p>That depends on your sharing selection and meeting software. Check your sharing preview. Odesseus does not guarantee invisibility or bypass interview controls.</p></details>
        <details><summary>What information should I add to my workspace?</summary><p>Add your resume and the job description so guidance can reflect your real experience and the role.</p></details>
      </section>
      <InterviewFooter />
    </div>
  </main>;
}

export function InterviewPricingPage() {
  return <main className={styles.site}><div className={styles.wrap}><InterviewHeader /><InterviewPricing /><InterviewFooter /></div></main>;
}
