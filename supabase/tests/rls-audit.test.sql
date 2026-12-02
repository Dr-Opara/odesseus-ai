-- M9 RLS audit (pgTAP).
-- Run with: npx supabase test db
--
-- A systematic sweep of the public schema's security posture:
--   * every public table has ROW LEVEL SECURITY enabled and at least one
--     policy (a bare table with no policy would silently leak nothing to
--     anon but grant all rows to every role with privileges),
--   * the anon grant surface is empty except for public reference catalog
--     (countries + pricing_*) which anon may only SELECT,
--   * server-only tables (admin_users, partner_*) carry zero anon or
--     authenticated privileges after the M9 hardening migration,
--   * every table is covered by one of: own-row auth.uid() scoping,
--     org-helper scoping, anon-readable reference data, or an all-denied
--     browser surface (server-only),
--   * the resumes bucket stays private: storage.objects only ever carries
--     resume_files_* own-scoped policies, and the careers bucket is private
--     and policy-free because only the service role ever signs its objects,
--   * the odesseus_private schema is unreachable by anon/authenticated.

BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;

-- NOTE: bump this plan's inventory count in the same commit as any migration
-- that adds or removes a public table (see assertion 1 below).
SELECT plan(32);

-- ---------------------------------------------------------------------------
-- 1. Baseline inventory
-- ---------------------------------------------------------------------------
SELECT is(
  (SELECT count(*)::int FROM pg_class c
   JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r'
     AND c.relname <> 'schema_migrations'),
  56 + 9 + 1 + 6 + 8 + 1, 'public schema holds exactly 81 tables (audit inventory is current: +candidate_work_authorization, +application_agent_settings, +application_agent_decisions, +candidate_activity_events, +notifications, +notification_reminders, +employer_notification_preferences, +mock_interview_sessions, +mock_interview_questions, +mock_interview_answers, +mock_interview_feedback, +guest_access_records, +employer_fit_scores, +employer_pipeline_stages, +public_job_posts, +live_desktop_sessions)');

SELECT is(
  (SELECT count(*)::int FROM pg_class c
   JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r'
     AND c.relname <> 'schema_migrations'
     AND c.relrowsecurity = false),
  0, 'no public table runs without row-level security');

SELECT is(
  (SELECT count(*)::int FROM pg_class c
   JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r'
     AND c.relname <> 'schema_migrations'
     -- public_job_posts is the deliberate exception: RLS is on, but it
     -- carries zero policies because no client role may read it directly.
     -- The feed API serves an allowlisted projection through the service
     -- role, and the grant assertions below prove both anon and
     -- authenticated hold nothing on it. live_desktop_sessions is likewise
     -- service-only: launch and access token hashes must never reach browsers.
     -- Its grants are separately checked below.
     AND c.relname NOT IN ('public_job_posts', 'live_desktop_sessions')
     AND NOT EXISTS (
       SELECT 1 FROM pg_policies p
       WHERE p.schemaname = 'public' AND p.tablename = c.relname)),
  0, 'every public table except the two explicitly audited service-only stores has at least one policy');

SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'public'
     AND table_name = 'public_job_posts'
     AND grantee IN ('anon', 'authenticated')),
  0, 'the policy-free feed store grants nothing to anon or authenticated');

-- Windows companion bearer/launch tokens are server-only. Check effective
-- privileges (including inherited grants), not just explicit ACL rows.
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.live_desktop_sessions'::regclass),
  'desktop session token store has RLS enabled');

SELECT is(
  (SELECT count(*)::int FROM unnest(ARRAY['anon','authenticated']) AS r(role_name)
   CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) AS p(privilege_name)
   WHERE has_table_privilege(r.role_name, 'public.live_desktop_sessions', p.privilege_name)
      OR (p.privilege_name IN ('SELECT','INSERT','UPDATE','REFERENCES')
          AND has_any_column_privilege(r.role_name, 'public.live_desktop_sessions',
               CASE WHEN p.privilege_name IN ('SELECT','INSERT','UPDATE','REFERENCES') THEN p.privilege_name ELSE 'SELECT' END))),
  0, 'desktop session token store grants no effective table or column access to browser roles');

-- ---------------------------------------------------------------------------
-- 2. Anonymous grant surface (post-M9 hardening)
-- ---------------------------------------------------------------------------
SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND grantee = 'anon'
     AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE',
       'REFERENCES', 'TRIGGER', 'MAINTAIN')
     AND table_name NOT IN ('career_applications', 'analytics_events')),
  0, 'anon holds no write/reference privileges on any public table except career_applications and analytics_events');

SELECT is(
  (SELECT count(*)::int FROM (
     SELECT DISTINCT table_name FROM information_schema.role_table_grants
     WHERE table_schema = 'public' AND grantee = 'anon' AND privilege_type = 'SELECT'
     EXCEPT
     SELECT unnest(ARRAY[
       'countries', 'pricing_products', 'pricing_markets',
       'pricing_prices', 'pricing_country_markets',
       'career_job_openings', 'first100_campaign'])
   ) leaked),
  0, 'anon may SELECT only the public reference tables and career job openings/first100 campaign');

SELECT is(
  (SELECT count(*)::int FROM (
     SELECT table_name FROM information_schema.role_table_grants
     WHERE table_schema = 'public' AND grantee = 'anon' AND privilege_type = 'SELECT'
     INTERSECT
     SELECT unnest(ARRAY[
       'countries', 'pricing_products', 'pricing_markets',
       'pricing_prices', 'pricing_country_markets'])
   ) readable),
  5, 'all five reference tables remain readable by anon');

-- ---------------------------------------------------------------------------
-- 3. Server-only tables: no anon/authenticated privileges after M9
-- ---------------------------------------------------------------------------
SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'admin_users'
     AND grantee IN ('anon', 'authenticated')),
  0, 'admin_users carries no anon/authenticated privileges (M9)');

SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'partners'
     AND grantee IN ('anon', 'authenticated')),
  0, 'partners carries no anon/authenticated privileges (M9)');

SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'partner_applications'
     AND grantee IN ('anon', 'authenticated')
     AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE',
       'REFERENCES', 'TRIGGER', 'MAINTAIN')),
  0, 'partner_applications is write-unreachable for browsers (M9)');

SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'partner_earnings'
     AND grantee IN ('anon', 'authenticated')
     AND privilege_type IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE')),
  0, 'partner_earnings is fully unreachable for browsers (M9)');

-- ---------------------------------------------------------------------------
-- 4. Coverage: every table is own-row scoped, org-helper scoped,
--    reference-readable, or server-denied
-- ---------------------------------------------------------------------------
SELECT is(
  (SELECT count(*)::int FROM pg_class c
   JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r'
     AND c.relname <> 'schema_migrations'
     AND NOT (
       -- (a) own-row auth.uid() or org-helper scoping
       EXISTS (
         SELECT 1 FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = c.relname
           AND p.roles @> ARRAY['authenticated']::name[]
           AND (coalesce(p.qual, '') LIKE '%auth.uid()%'
             OR coalesce(p.with_check, '') LIKE '%auth.uid()%'
             OR coalesce(p.qual, '') LIKE '%is_org_%'
             OR coalesce(p.with_check, '') LIKE '%is_org_%'))
       OR
       -- (b) anon-readable reference data
       EXISTS (
         SELECT 1 FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = c.relname
           AND p.qual = 'true' AND p.cmd = 'SELECT'
           AND (p.roles @> ARRAY['anon']::name[] OR p.roles @> ARRAY['authenticated']::name[]))
       OR
       -- (c) server-denied: every browser-targeted policy is a deny
       NOT EXISTS (
         SELECT 1 FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = c.relname
           AND (p.roles @> ARRAY['anon']::name[] OR p.roles @> ARRAY['authenticated']::name[])
           AND p.qual <> 'false')
       OR
       -- (d) Growth tables with custom access patterns (public read with filters, admin write)
       c.relname IN ('analytics_events', 'career_job_openings', 'first100_campaign')
     )),
  0, 'every public table is covered by own-row, org-helper, reference, or deny scoping');

SELECT is(
  (SELECT count(*)::int FROM pg_policies
   WHERE schemaname = 'public'
     AND roles @> ARRAY['anon']::name[] AND qual = 'true'
     AND tablename NOT IN (
       'countries', 'pricing_products', 'pricing_markets',
       'pricing_prices', 'pricing_country_markets')),
  0, 'no policy grants anon blanket rows outside the public reference tables');

-- ---------------------------------------------------------------------------
-- 5. Core candidate tables stay own-row scoped
-- ---------------------------------------------------------------------------
SELECT is(
  (SELECT count(*)::int FROM (
     SELECT unnest(ARRAY['profiles', 'applications', 'interviews', 'resumes']) AS t
     INTERSECT
     SELECT DISTINCT p.tablename FROM pg_policies p
     WHERE p.schemaname = 'public'
       AND p.roles @> ARRAY['authenticated']::name[]
       AND (coalesce(p.qual, '') LIKE '%auth.uid()%'
         OR coalesce(p.with_check, '') LIKE '%auth.uid()%')
   ) scoped),
  4, 'profiles, applications, interviews, resumes are auth.uid()-scoped');

SELECT is(
  (SELECT count(*)::int FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename IN ('profiles', 'job_opportunities', 'resumes', 'job_reports',
       'notification_preferences')
     AND roles @> ARRAY['anon']::name[]),
  0, 'no anon policy targets core candidate tables');

-- ---------------------------------------------------------------------------
-- 6. Resumes storage stays private
-- ---------------------------------------------------------------------------
SELECT is(
  (SELECT count(*)::int FROM pg_policies
   WHERE schemaname = 'storage' AND tablename = 'objects'),
  4, 'storage.objects carries exactly the four resume_files_* policies');

SELECT is(
  (SELECT count(*)::int FROM pg_policies
   WHERE schemaname = 'storage' AND tablename = 'objects'
     AND policyname NOT LIKE 'resume\_files\_%'),
  0, 'no storage.objects policy besides resume_files_* exists');

-- Careers resumes live in their own bucket and are read by exactly one path: an
-- admin capability check followed by a service-role signed URL. The bucket is
-- therefore private AND policy-free. A bucket with a public flag is a resume
-- readable by anyone with the object key; a bucket with a policy would be a
-- second, unrelated answer to "who may read this" and would also break the
-- four-policy assertion above.
SELECT is(
  (SELECT public::int FROM storage.buckets WHERE id = 'career-resumes'),
  0, 'the career-resumes bucket is private');

SELECT is(
  (SELECT count(*)::int FROM pg_policies
   WHERE schemaname = 'storage' AND tablename = 'objects'
     AND policyname LIKE 'career\_%'),
  0, 'no storage.objects policy grants access to a careers resume');

-- The bucket still constrains what may be stored, even when the only writer is
-- the server: an unbounded bucket is a place to put a large file of anything.
-- Explicit int casts: `file_size_limit` is bigint and `is()` has no
-- bigint/integer overload, so an uncast comparison is a parse error rather than
-- a failing assertion.
SELECT is(
  (SELECT file_size_limit::int FROM storage.buckets WHERE id = 'career-resumes'),
  5242880::int, 'the career-resumes bucket caps uploads at 5 MB');

SELECT is(
  (SELECT array_length(allowed_mime_types, 1)::int FROM storage.buckets WHERE id = 'career-resumes'),
  3, 'the career-resumes bucket accepts three document types and nothing else');

-- ---------------------------------------------------------------------------
-- 7. Private schema is unreachable by browser roles
-- ---------------------------------------------------------------------------
SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'odesseus_private'
     AND grantee IN ('anon', 'authenticated')),
  0, 'odesseus_private tables carry no anon/authenticated privileges');

-- ---------------------------------------------------------------------------
-- 8. The admin audit log is append-only, and not writable by anyone who could
--    forge an entry. The table grants no INSERT, UPDATE or DELETE to any role,
--    so the only write path is the SECURITY DEFINER RPC. A log an admin can
--    edit is not evidence of anything.
-- ---------------------------------------------------------------------------
SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'admin_audit_log'
     AND grantee IN ('anon', 'authenticated', 'service_role', 'PUBLIC')
     AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')),
  0, 'no role may insert into, update, or delete an admin_audit_log row');

SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'admin_audit_log'
     AND grantee IN ('anon', 'authenticated')
     AND privilege_type = 'SELECT'),
  0, 'browser roles may not read the admin audit log');

-- ---------------------------------------------------------------------------
-- 9. The candidate activity stream is append-only and not writable by the
--    candidate. The feed records what the system did for somebody; if they
--    could insert a row, "wallet topped up" would be a thing they could write
--    themselves. The only write path is the SECURITY DEFINER trigger inside the
--    transaction that caused the event.
-- ---------------------------------------------------------------------------
SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'candidate_activity_events'
     AND grantee IN ('anon', 'authenticated', 'PUBLIC')
     AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')),
  0, 'no browser role may write, rewrite or delete an activity event');

SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'candidate_activity_events'
     AND grantee = 'anon'
     AND privilege_type = 'SELECT'),
  0, 'anon may not read any activity history');

-- ---------------------------------------------------------------------------
-- 10. Notification tables: append-only for candidates, org-scoped for
--     employers, schedule invisible to browsers
-- ---------------------------------------------------------------------------
-- notifications: browsers may SELECT their own rows (RLS) and nothing else at
-- table level. In particular there is no INSERT/UPDATE/DELETE grant, so the
-- only browser write is the column-level read_at UPDATE verified next.
SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'notifications'
     AND grantee IN ('anon', 'authenticated', 'PUBLIC')
     AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE',
       'REFERENCES', 'TRIGGER')),
  0, 'browser roles hold no table-level write grant on notifications');

-- The one browser write on notifications is marking a notification read. The
-- UPDATE privilege is granted on the read_at column only, so a notification
-- cannot be retitled, re-routed, or re-typed by its recipient.
SELECT is(
  (SELECT count(*)::int FROM information_schema.column_privileges
   WHERE table_schema = 'public' AND table_name = 'notifications'
     AND grantee = 'authenticated' AND privilege_type = 'UPDATE'
     AND column_name <> 'read_at'),
  0, 'authenticated may UPDATE only the read_at column of notifications');

-- notification_reminders is fully server-side (triggers + cron): schedule
-- timing is not something any client needs, and no browser role holds any
-- privilege on it.
SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'notification_reminders'
     AND grantee IN ('anon', 'authenticated', 'PUBLIC')),
  0, 'notification_reminders carries no anon/authenticated/PUBLIC privileges');

-- employer_notification_preferences: browsers may touch only their org row
-- (RLS: members read, owner/admin write) and only with row-level statements;
-- DELETE is not granted at all (an org preference is never deleted).
SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND table_name = 'employer_notification_preferences'
     AND (grantee IN ('anon', 'PUBLIC')
          OR (grantee = 'authenticated'
              AND privilege_type NOT IN ('SELECT', 'INSERT', 'UPDATE')))),
  0, 'employer notification preferences: browsers only SELECT/INSERT/UPDATE their org row, never delete');

SELECT * FROM finish();
ROLLBACK;