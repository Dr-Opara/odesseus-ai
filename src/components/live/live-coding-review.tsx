"use client";

import { useEffect, useRef, useState } from "react";
import { codingLanguages, codingReviewOutput, type CodingReview, type CodingReviewInput } from "@/lib/live/coding-review";

export default function LiveCodingReview({ interviewId, sessionId }: { interviewId: string; sessionId: string }) {
  const [language, setLanguage] = useState<CodingReviewInput["language"]>("Python");
  const [focus, setFocus] = useState<CodingReviewInput["focus"]>("explain");
  const [code, setCode] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [review, setReview] = useState<CodingReview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  async function reviewCode() {
    if (!authorized || !code.trim() || requestRef.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    setError("");
    setReview(null);
    try {
      const response = await fetch(`/api/interviews/${encodeURIComponent(interviewId)}/live/coding-review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, authorized, language, focus, code }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Review unavailable.");
      setReview(codingReviewOutput.parse(data.review));
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Review unavailable.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (requestRef.current === controller) requestRef.current = null;
    }
  }

  function clear() {
    requestRef.current?.abort();
    requestRef.current = null;
    setBusy(false);
    setCode("");
    setReview(null);
    setError("");
    setAuthorized(false);
  }

  return <section className="card" style={{ padding: 24, gridColumn: "1 / -1", minWidth: 0 }} aria-labelledby="live-coding-heading">
    <div className="badge">Live Coding · Preview</div>
    <h2 id="live-coding-heading" style={{ fontSize: 24, margin: "12px 0 8px" }}>Review your code</h2>
    <p className="muted">In an interview where AI assistance is permitted, paste your own code to discuss its behavior, complexity and potential edge cases. Do not include secrets or confidential code.</p>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, margin: "18px 0" }}>
      <label style={{ display: "grid", gap: 5, flex: "1 1 180px" }}>Language
        <select className="input" value={language} onChange={e => setLanguage(e.target.value as CodingReviewInput["language"])} disabled={busy}>{codingLanguages.map(lang => <option key={lang}>{lang}</option>)}</select>
      </label>
      <label style={{ display: "grid", gap: 5, flex: "1 1 180px" }}>Review focus
        <select className="input" value={focus} onChange={e => setFocus(e.target.value as CodingReviewInput["focus"])} disabled={busy}>
          <option value="explain">Explain code</option><option value="debug">Identify potential issues</option><option value="complexity">Analyze complexity</option><option value="tests">Consider edge cases</option>
        </select>
      </label>
    </div>
    <label style={{ display: "grid", gap: 8 }}>Your code
      <textarea className="input" rows={9} maxLength={8000} value={code} onChange={e => { setCode(e.target.value); setReview(null); }} disabled={busy} placeholder="Paste code you are permitted to share" style={{ width: "100%", fontFamily: "monospace", resize: "vertical" }} spellCheck={false} />
    </label>
    <p className="muted" style={{ fontSize: 12 }}>{code.length}/8000 characters</p>
    <label className="live-consent"><input type="checkbox" checked={authorized} onChange={e => setAuthorized(e.target.checked)} disabled={busy} /><span>I am permitted to use AI for this interview and to send this code to the AI provider for review.</span></label>
    <div className="live-controls">
      <button type="button" className="btn btn-primary" disabled={busy || !authorized || !code.trim()} onClick={reviewCode}>{busy ? "Reviewing…" : "Review code"}</button>
      <button type="button" className="btn btn-secondary" onClick={clear}>Clear</button>
    </div>
    {error ? <p className="review-note" role="alert">{error}</p> : null}
    {review ? <div aria-live="polite" style={{ marginTop: 20 }}>
      <h3>Code review</h3><p>{review.summary}</p>
      {review.observations.length ? <><h4>Observations</h4><ul style={{ paddingLeft: 20 }}>{review.observations.map((item,i) => <li key={i}>{item}</li>)}</ul></> : null}
      {review.questionsToConsider.length ? <><h4>Questions to consider</h4><ul style={{ paddingLeft: 20 }}>{review.questionsToConsider.map((item,i) => <li key={i}>{item}</li>)}</ul></> : null}
      {review.caution ? <p className="review-note">{review.caution}</p> : null}
      <p className="muted" style={{ fontSize: 12 }}>AI-generated review. No code was executed or tests run.</p>
    </div> : null}
  </section>;
}
