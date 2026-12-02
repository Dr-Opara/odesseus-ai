import MarketingNav from "@/components/marketing-nav";
import MarketingFooter from "@/components/marketing-footer";
import MobileScreen from "@/components/mobile/mobile-screen";

export default function AboutPage(){return <>
<main className="figma-site figma-soft-page odesseus-desktop-only"><div className="figma-page-wrap"><MarketingNav/><section className="figma-page-hero"><span className="figma-eyebrow">ABOUT ODESSEUS</span><h1>Real-time interview assistance, built around your own experience.</h1><p>Odesseus Live pairs live transcription with AI guidance grounded in your resume and the job description — so you stay the one answering.</p></section><section className="figma-two-grid"><article className="figma-info-card lavender"><h2>Who we help</h2><p>Candidates preparing for behavioral, professional and technical interviews, on Windows.</p></article><article className="figma-info-card navy"><h2>Who we are</h2><p>A US-based team building practical AI tools for interviews.</p></article></section><section className="figma-three-grid"><article className="figma-info-card peach"><h2>You stay the speaker</h2><p>Odesseus never answers on your behalf. It shows guidance; you decide what to say.</p></article><article className="figma-info-card cyan"><h2>Grounded in your experience</h2><p>Guidance comes from your resume and the role, never invented qualifications.</p></article><article className="figma-info-card green"><h2>ProcessPilot</h2><p>Developed by ProcessPilot Technologies LLC.</p></article></section></div><MarketingFooter/></main>

<MobileScreen index="29" title="About Odesseus.ai" lead="Real-time AI interview assistance." minHeight={900}>
  <div className="m-list">
    <div className="m-card"><span className="m-copy"><strong>What Odesseus does</strong><small>Live transcription and AI guidance during interviews, grounded in your resume and the job description.</small></span></div>
    <div className="m-card"><span className="m-copy"><strong>Who we help</strong><small>Candidates preparing for behavioral, professional and technical interviews, on Windows.</small></span></div>
    <div className="m-card"><span className="m-copy"><strong>Who we are</strong><small>A US-based team building practical AI tools for interviews.</small></span></div>
  </div>
  <div className="m-splash-footer" style={{ marginTop: 20, color: "var(--m-ink)" }}>
    <strong>Odesseus.ai</strong>
    <span style={{ color: "var(--m-muted)" }}>AI interview assistance. Built around you.</span>
  </div>
</MobileScreen>
</>}
