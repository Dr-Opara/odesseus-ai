# Interview Assistant Pivot — Progress Log

Branch: `pivot/interview-assistant-website` · PR [#70](https://github.com/Dr-Opara/odesseus-ai/pull/70) · Production branch: `main` (not touched directly).

Source of truth for the new product direction: `AGENTS.md` → "Product pivot (2026-11-29)". Odesseus is now a
dedicated AI interview assistant (Interview Workspace, Odesseus Live, Odesseus Live Coding, Windows desktop
app, Stripe billing, auth/account, admin/security/support). Everything else is being retired from the
*application surface* — new purchases disabled, nav/routes/APIs removed — while historical data, financial
records, and existing paid entitlements are preserved untouched.

**Superseded documents:** `docs/development/pricing-migration-plan.md` and `docs/development/pricing-engine.md`
describe an earlier wallet/Apply-based pricing migration (Standard/Smart Apply, employer plans, featured
listings, recruiter seats) that predates the 2026-11-29 pivot decision. That plan is not being executed;
the interview-assistant pricing model (§ below) replaces it. Left in place as historical record, not acted on.

---

## Completed

### Phase 2 — Fix CI and Supabase (done, verified, pushed)
- **Root cause:** `tests/integration/employer-application-attribution.test.ts:251` still pinned the RLS
  audit inventory string to "80 tables"; migration `20261122000000_live_desktop_sessions.sql` (commit
  `3e56f60`) had already bumped the real count to 81 and updated `rls-audit.test.sql` accordingly.
- **Fix:** updated the test's expected regex/comment to 81 tables + `live_desktop_sessions`. Commit `5a9a363`.
- **Independent verification of `live_desktop_sessions`:** read the migration directly — RLS enabled, zero
  policies, `revoke all` from `public`/`anon`/`authenticated`, full grant to `service_role` only. Matches
  the audit test's effective-privilege checks (`has_table_privilege` / `has_any_column_privilege`).
- **Verified the 3 previously-committed fixes** (`employer-jobs-and-subscriptions.test.sql`,
  `live-guests.test.sql`, `rls-audit.test.sql`, commits `698d7e0`/`a6e5ade`/`3e56f60`): all replace
  calendar-anchored fixture dates with transaction-relative `now() ± interval` so they don't rot as real
  time passes. Confirmed by reading each diff.
- **Local verification on a fresh `supabase db reset --local`:**
  - `npx vitest run` → 1911/1911 passed
  - `npx supabase test db --local` → 1357/1357 passed (pgTAP)
  - `npx supabase db lint --local --level warning` → no schema errors
  - `npx tsc --noEmit` → clean
  - `npx eslint .` → 0 errors, 1 pre-existing warning (`<img>` in `company-logo.tsx`, unrelated)
  - `npm run build` → compiles, typechecks, generates all pages successfully
- **CI confirmed green on GitHub** after push: run `46807390804`, both `build-and-test` and `database`
  jobs passed.
- Note: the local Supabase Docker stack had to be started fresh (Docker Desktop wasn't running) and then
  `db reset` to apply this branch's migrations — a stale reused local DB volume from a different branch
  was initially missing `live_desktop_sessions` and showed unrelated stale-data test failures that
  disappeared after reset. Not a code bug.

### Phase 3 — Audit + remove obsolete product surfaces (done, verified, not yet pushed)

**Product decisions made (confirmed with the task owner), not assumptions:**
- No real employer subscribers exist in production → safe to remove the employer dashboard, billing,
  and webhook handling outright rather than preserving a billing/cancel-only page.
- Google/Yahoo email+calendar integration and candidate work-authorization settings were not explicitly
  named for removal, but existed only to support job-matching/auto-apply. Removed both, since neither has
  a purpose under the new manual-interview-creation flow.

**What stayed, deliberately — a correction mid-pass:** `/interviews/[id]/analysis` (post-interview
analysis), `/api/interviews/[id]/post-analysis`, `/api/interviews/[id]/readiness`, and `/api/follow-ups/*`
were initially deleted on the theory that "standalone preparation and post-interview analysis products"
meant these. They don't — `applicantLiveLinks()` in `src/lib/live/transport.ts` routes every Live session's
end directly to the analysis page, and the analysis page itself renders `FollowUpEditor`. These are the
core Live post-session flow, not a separable product. Restored before committing.

**Removed (routes, APIs, components, lib code — no DB schema/migration changes):**
- Job marketplace + matching: `/jobs`, `/job-search`, `/match*`, `/preview/job-showcase`,
  `/api/jobs`, `/api/match`.
- Automated applications: `/applications*`, `/apply*`, `/api/applications`, `/api/apply`.
- Employer dashboard + subscriptions + featured listings + recruiter seats: all of `/employers/*`,
  `src/lib/employer/`, `src/lib/employers/`, `src/components/employer*`, `/api/employer`,
  `/api/admin/job-reports`, `/report-job`, `/api/job-reports`.
- Affiliate/referral/"Earn While You Search": `/partners/*`, `/settings/referrals`,
  `src/lib/partners/`, `partner-application-form.tsx`, `partner-content-form.tsx`,
  `mobile-refer-friend.tsx`, `referral-capture.tsx` (was already unrendered), referral-capture branch
  in `src/app/login/actions.ts`.
- "First 100 Applicants": `/first-100`, `/api/first-100`.
- Mock interviews: embedded in the now-deleted employer candidate-review view; no standalone route existed.
- Guest interview access (Live Share link-sharing): `/guest-live/*`, `/api/live/guest-access/*`,
  `/api/live/guest-links`, `/api/live/guests*`, `src/lib/interviews/guest-transport.ts`,
  `src/components/live/guest*`. `src/lib/interviews/guest-share.ts` was **trimmed, not deleted** — it
  still guards historical `source='guest_share_link'` rows out of the owner's dashboard/export/Live
  routes, which several core Live API routes depend on.
- Resume tailoring: `/resume-tailoring/*`, `/api/tailor`.
- Email/calendar integration (product decision above): `/integrations/*`, `/api/integrations/google/*`,
  `/api/cron/google-sync`, `src/lib/integrations/` (google-auth/detection/extract/sync, indeed.ts).
- Work authorization settings (product decision above): `/settings/work-authorization`,
  `/settings/job-preferences`.
- Cron jobs: `expire-featured-listings`, `google-sync`, `job-discovery`, `refresh-job-feed` — removed from
  disk **and from `vercel.json`**, which still scheduled all four. That mismatch would have meant silent
  404s from the scheduler in production; caught by `tests/unit/proxy-public-surfaces.test.ts`.
- Billing catalog: `employerPlans`, `employerRecruiterSeat`, `employerFeaturedTiers`,
  `employerPlanForAmount` removed from `src/lib/billing/catalog.ts` (zero remaining consumers).
  `applyRates` and `wallet_*` SKUs deliberately **left in place** — threaded through `billing/page.tsx`,
  `candidate/dashboard.ts`, `wallet/service.ts`, `pricing/candidate-pricing.ts`; Phase 6 rewrites this
  surface wholesale for the new 2-SKU model, so touching it now would be redone work.

**Stripe webhook (`src/app/api/webhooks/stripe/route.ts`), rewritten not patched:** removed
`handleFeaturedListingCheckout`, the employer/seat branches of `handleInvoicePaid` and
`handleSubscriptionLifecycle`, the `charge.refunded` partner-commission-reversal handler, and the
checkout-completed partner-referral-attribution block. Kept byte-for-byte: Live renewal/lifecycle sync,
candidate checkout fulfillment (wallet top-ups + Live SKUs), webhook signature verification, idempotency/
retry-queue plumbing. `src/lib/retry/job-types.ts` still lists 4 now-unused job types
(`application_finalization`, `employer_subscription_sync`, `recruiter_seat_sync`,
`featured_job_activation`) alongside the 2 retained ones (`email_delivery`, `live_membership_sync`) —
inert (nothing enqueues them) but not yet trimmed; flagged below.

**Auth proxy (`src/lib/supabase/proxy.ts`) — real latent exposure, not just dead code:** the proxy's
`publicExactPaths`/`publicPrefixPaths` still allowed *unauthenticated* access to `/apply`, `/employers*`,
`/partners*`, `/preview/job-showcase`, `/first-100`, `/api/jobs/home-feed`, `/guest-live`, and
`/api/live/guest-access` — all now-deleted or soon-to-be-retired surfaces. Removed every entry tied to a
retired feature. Caught by `tests/unit/final-rc-boundaries.test.ts` and
`tests/unit/proxy-public-surfaces.test.ts`, both of which assert this list against the real route tree
rather than a hand-maintained copy.

**Also fixed in passing (small, contained, not owned by a later phase):**
- `src/app/admin/system/page.tsx` and `src/app/api/admin/system/test/route.ts` imported `isAdmin` from
  `@/lib/partners/service` — a generic admin-role check that happened to live in the partner lib.
  Repointed both to `resolveAdminRole` from `@/lib/admin/authorize` directly before deleting the partner
  lib. Also dropped the dead `/admin/partners` link and the `ODESSEUS_PARTNER_FROM_EMAIL`/Browserbase/
  job-source env-var rows from the system-readiness page.
- `src/app/careers/page.tsx` (retained company hiring page, not owned by Phase 4/5): the "Growth /
  Partnerships Lead" listing's apply link and a standalone "Join the Partner Program" CTA both pointed at
  the deleted partner-signup flow. Repointed the former to `/signup?ref=...` (matching the other three
  listings) and removed the latter.
- `mobile-profile.tsx` / `mobile-settings.tsx`: dropped dead "Job Preferences" / "Refer a Friend" menu rows.

**Full local verification, repeated after every batch of edits, clean on the final pass:**
- `npx vitest run` → 1176/1176 passed (105 → 103 files; wholesale-deleted or surgically trimmed test
  files for every removed feature)
- `npx supabase test db --local` → 1357/1357 passed (schema untouched this phase, as designed)
- `npx supabase db lint --local --level warning` → no schema errors
- `npx tsc --noEmit` → clean
- `npx eslint .` → 0 errors, 1 pre-existing warning (unrelated)
- `npm run build` → 69 pages (down from 130 pre-Phase-3), compiles and typechecks clean

**Not yet done, flagged rather than silently skipped:**
- `src/lib/retry/job-types.ts` / `handlers.ts`: 4 dead job types not trimmed (harmless — nothing enqueues
  them — but should go when touching this file again).
- `src/lib/mobile/screen-map.ts`: a few dead QA-tool screen-index entries (`/resume-tailoring/`,
  `/settings/job-preferences`, `/settings/referrals`) — inert lookup table, not user-facing.
- `src/app/api/admin/system/test/route.ts`: still imports `@/lib/apply/browserbase` and job-source
  provider checks for diagnostics on now-removed providers. Explicitly Phase 12's ("Admin dashboard +
  security audit") job — left alone rather than redone there.
- `src/app/onboarding`, `/integrations` landing, `src/lib/apply/*`, `src/workflows/application` (referenced
  in the superseded pricing-migration-plan.md) not audited this pass — not blocking, not obviously broken.

---

## Outstanding phases (not started)

4. Complete the marketing website (Parakeet AI as messaging/structure reference only; Odesseus branding
   preserved).
5. Rebuild the interview workspace to create interviews directly, without job-application coupling.
6. New Stripe pricing: Single Interview $19.99 one-time (60 min max), Monthly $149/mo unlimited. Existing
   Stripe billing core lives in `src/lib/stripe.ts`, `src/lib/billing/catalog.ts`,
   `src/app/api/webhooks/stripe/route.ts`.
7. Server-side 60-minute session enforcement (authoritative timestamps, reconnection, heartbeat,
   stale-session cleanup, no client-trusted countdown).
8. Improve Odesseus Live (transcription accuracy, latency, question detection, context retention, etc.).
9. Complete Odesseus Live Coding (languages, debugging, complexity analysis, system design) behind a
   feature flag until verified; no untrusted code execution on the production server.
10. Complete the Windows desktop application (secure install, launch tickets, token lifecycle, audio
    capture, sync, reconnection, updates, clean shutdown).
11. Meeting-platform compatibility testing (Zoom, Teams, Google Meet, Webex) — **requires live accounts
    and manual testing**; will report actual results per platform rather than assuming compatibility.
12. Admin dashboard simplification + security audit (auth, RLS, API authz, rate limiting, secrets,
    payment integrity, data retention).
13. Full test + production-readiness pass (all suites + Stripe test-mode transactions + e2e + mobile +
    Windows compat).

## Known blockers / things needing input or credentials, not yet hit
- Stripe test-mode keys/webhook secret for this environment — needed for Phase 6 verification.
- Windows desktop app build toolchain/location — not yet located on disk.
- Real meeting-platform (Zoom/Teams/Meet/Webex) accounts for Phase 11 — manual testing, can't be scripted.

## Required environment variables
(to be filled in as Phase 6/7/10 land — tracking here as discovered)

## Production deployment checklist
(to be filled in during Phase 13)
