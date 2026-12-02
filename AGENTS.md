# Odesseus Engineering Guide

## Product pivot (2026-11-29)

Odesseus is now a dedicated AI interview assistant: workspace, Odesseus Live, Windows desktop companion and Stripe billing. The approved new offer is $19.99 for one 60-minute interview or $149/month for unlimited minutes. No mock interviews, marketplace, applications, employer products, affiliate or guest sharing offers. Preserve historical data and existing paid entitlements until a tested migration. Do not enable new checkout until Stripe prices, webhook fulfillment and session enforcement agree. The older rules below describe legacy implementation, not approved new sales. Live guidance is allowed on the public marketing website; never build stealth, evasion or interview-rule bypass.

## Product rules

- Keep the interface calm, minimal, and obvious.
- Prefer one primary action per screen.
- Avoid noisy dashboards, excessive analytics, neon AI styling, and unnecessary controls.
- The main app navigation should remain small.
- Show users what needs attention, not everything the system knows.
- Do not invent candidate experience, certifications, skills, dates, achievements, education, clearance, or application answers.
- Optimize verified truth. Never manufacture qualifications.
- Sensitive demographic data must never be inferred.

## Current stack

- Next.js App Router
- TypeScript
- React
- Tailwind CSS
- Supabase Auth/Postgres/Storage
- Vercel AI SDK + OpenAI
- Vercel deployment
- Stripe planned for billing

## Security rules

- Every exposed Supabase user-data table must have RLS.
- Scope user rows with auth.uid() ownership checks.
- Never put Supabase service-role/secret keys in NEXT_PUBLIC variables.
- Never put OPENAI_API_KEY in browser code.
- Wallet balances and credits are server-controlled; browser users must not be able to grant themselves funds.
- Resume files are private user data.
- Model calls handling resumes should use server-side routes and disable provider storage when supported.

## AI rules

- Resume/profile data is the candidate source of truth.
- Match scores are evidence assessments, not probabilities.
- Odesseus does not create resumes from scratch. It edits the user's existing uploaded resume for a specific job.\n- Resume tailoring may rewrite, reorder, clarify, emphasize, or remove irrelevant material.
- Resume tailoring must not add unsupported facts.
- Each material resume change should be auditable against verified evidence.
- Do not silently submit a tailored resume without user approval.

## Billing rules

- Candidate core usage is pay-per-use from a prepaid wallet. No subscription for candidate core usage; employer plans and recruiter seats may be recurring subscriptions.
- Standard Apply charges $0.39 per verified successful submission, across supported job boards and direct employer career sites (Workday, Indeed, UN Careers / UN job portals, Greenhouse, Lever, Ashby, iCIMS, direct company career websites, corporate ATS portals, and other supported job boards/employer application sites) — no platform-specific fee.
- Smart Apply charges $0.99 per verified successful submission. Smart Apply may add deeper automation (account creation, multi-page ATS navigation, question completion from known candidate data, resume tailoring, document attachment, retry/recovery, application package preparation) but must preserve user approval before final submission, no silent submission, stop/escalate on uncertain answers, and charging only after a verified successful submission.
- Wallet top-ups: $10, $20, $50.
- Failed/unsupported/paused/cancelled application attempts, closed jobs, incomplete CAPTCHA/MFA/verification, and unconfirmed submissions must not deduct wallet funds.
- Interview preparation is free.\n- Odesseus does not require email inbox access to detect interviews; users return when they receive an interview invitation.
- Odesseus Live pricing: Single $14.99, Monthly $19.99, Personal Annual $99, Share Annual $499.
- Odesseus Live Share has **no guest cap**: no allowance, no slot consumption, no concurrency accounting, no activation window, no post-interview expiry. A Share Annual applicant generates secure Guest Live Access links and shares them. Per-token rate limits on the guest routes are abuse protection, not a commercial quota. Do not reintroduce a guest/session cap, and do not authorize on `guest_limit` or `guest_count` — those columns are historical.
- Live session access remains authenticated. Public marketing for the new interview assistant is approved; legacy SKUs are not to be advertised.
- Interview pass should be consumed only when the live session actually starts.
- Employer plans: Starter $79 / 3 jobs, Growth $149 / 10 jobs, Business $299 / 25 jobs (recurring).
- Featured listings: $29 / 7 days, $49 / 14 days, AI Featured $129 / 30 days.
- Recruiter seat: $20/month per additional employer-team seat.

## Git workflow

- Do not commit directly to main.
- Build features on scoped branches.
- Keep PRs focused by milestone.
- Run npm install, npm run build, and npm run lint before requesting merge when network access permits.
- Keep dependencies pinned and commit the lockfile when dependencies are installed locally.

## Database workflow

- Prefer explicit schema changes with reviewable SQL.
- Run Supabase security and performance advisors after schema changes.
- Do not weaken RLS to fix permission errors.

## UX language

Prefer human language:
- "I found 12 roles worth looking at."
- "Your resume is ready."
- "Review changes."
- "Approve resume."

Avoid robotic language:
- "AI AGENT EXECUTED TASK"
- "AUTONOMOUS WORKFLOW COMPLETE"
- excessive exclamation marks

## Current milestones

v0.1: foundation, auth, onboarding, dashboard
v0.2: Odesseus Match
v0.3: resume tailoring, diff review, explicit approval\nv0.4: credits + Stripe billing\nv0.5: Odesseus Apply assisted browser workflow\nv0.6: Odesseus Track application lifecycle
v0.7: provider-neutral Email + Calendar detection\nv0.8: Interview Workspace / Readiness
v0.9: Multi-Round Interview Memory
v0.10: Odesseus Live realtime interview assistant
v0.11: Post-Interview Analysis + Follow-Up

Next expected milestone:
- integration, merge, runtime QA in VS Code + Codex
- connect Vercel and production API credentials
- end-to-end browser testing


## Integration rules

- Email and Calendar are independent capabilities.
- Never make Gmail a product dependency.
- Normalize provider signals before they reach application tracking.
- OAuth providers should use the narrowest read-only scopes needed.
- iCloud/custom IMAP secrets must stay in Supabase Vault, not ordinary tables.
- Ambiguous messages must not silently change application status.


## Interview memory rules

- Round memory may contain user-recorded observations, questions, topics, examples, and commitments.
- Do not treat interviewer signals as verified intent.
- Do not predict hiring outcomes.
- Prior-round memory should improve continuity, not encourage fabricated stories.
- Phase 10 Live can populate this model from transcript context.
- Full post-interview analysis belongs after Live.


## Live interview rules

- The candidate remains the actual speaker.
- Require explicit audio consent before transcription.
- Do not implement stealth, concealment, monitoring bypass, anti-cheat evasion, or employer-control circumvention.
- A Live pass is consumed only after the realtime connection successfully activates.
- Reconnects to the same active Live session must be idempotent.
- Live guidance must remain grounded in frozen verified candidate context.


## Post-interview rules

- Analysis is factual and non-predictive.
- Do not score the interview or estimate hiring probability.
- Mixed-audio transcripts may have uncertain speaker attribution; state limitations.
- Preserve user-entered round notes when merging transcript-derived memory.
- Follow-up drafts require user review/approval before send.
- Outbound email authorization must remain separate from read-only detection permissions.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
