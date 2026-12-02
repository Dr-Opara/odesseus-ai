/**
 * Guest-share interview guarding, shared server logic.
 *
 * Guest Live Access (no-account link sharing) has been retired as a product
 * surface: there is no more link-minting UI and no more token-scoped guest
 * routes. What remains here is the guard logic that keeps any historical
 * `interviews` rows written with source = 'guest_share_link' out of the
 * owner's authenticated dashboard, export, reminders, and workspace/Live
 * routes — the same filtering behavior those rows always had, kept so
 * historical data stays exactly as private as it was when it was written.
 */

import { createServiceClient } from "@/lib/supabase/service";

/** Interview source marking rows that belong to a guest session. */
export const GUEST_SHARE_SOURCE = "guest_share_link";

type ServiceClient = ReturnType<typeof createServiceClient>;

/**
 * True when a candidate-facing read must skip this interview: guest-share
 * rows are private to their guest session even though they share the
 * owner's user_id.
 */
export function isGuestShareInterview(row: { source: string | null }): boolean {
  return row.source === GUEST_SHARE_SOURCE;
}

/**
 * Owner-side guard for per-interview routes (workspace, settings, audit,
 * eligibility): returns the interview when it is a genuine candidate row,
 * null when it is missing or belongs to a guest session. Guest content is
 * reachable only through the token-scoped guest routes.
 */
export async function getCandidateInterview(
  service: ServiceClient,
  interviewId: string,
  userId: string
): Promise<{ id: string } | null> {
  const { data } = await service
    .from("interviews")
    .select("id,source")
    .eq("id", interviewId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!data || isGuestShareInterview(data)) return null;
  return data;
}

/**
 * Owner-side guard for Live session routes (activate, end, fail, recover,
 * transcript, webrtc): a guest-linked session must never be driven through
 * the applicant's authenticated endpoints. Returns true when the caller may
 * proceed.
 */
export async function isCandidateLiveSession(
  service: ServiceClient,
  sessionId: string,
  interviewId: string,
  userId: string
): Promise<boolean> {
  const [{ data: session }, { data: interview }] = await Promise.all([
    service
      .from("live_interview_sessions")
      .select("id")
      .eq("id", sessionId)
      .eq("interview_id", interviewId)
      .eq("user_id", userId)
      .maybeSingle(),
    service
      .from("interviews")
      .select("source")
      .eq("id", interviewId)
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  if (!session || !interview) return false;
  return !isGuestShareInterview(interview);
}

/** PostgREST OR filter matching every non-guest interview, nulls included. */
export const NON_GUEST_INTERVIEW_FILTER =
  "source.is.null,source.neq.guest_share_link";
