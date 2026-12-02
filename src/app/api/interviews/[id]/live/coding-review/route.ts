import { NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { openai } from "@ai-sdk/openai";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { isCandidateLiveSession } from "@/lib/interviews/guest-share";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { codingReviewInput, codingReviewOutput, CODING_REVIEW_SYSTEM } from "@/lib/live/coding-review";

const response = (error: string, status: number) => NextResponse.json({ error }, { status });

// An opt-in development feature. Do not enable in production until paid-session
// expiry, concurrency and distributed rate limiting have been verified.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (process.env.ODESSEUS_LIVE_CODING_ENABLED !== "true") return response("Live Coding preview is not enabled.", 404);
  const model = process.env.ODESSEUS_LIVE_GUIDANCE_MODEL;
  if (!model) return response("Live Coding model is not configured.", 503);

  const { id } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return response("Please sign in again.", 401);

  const rate = checkRateLimit(`live:coding:${userId}`, 6, 60000);
  if (!rate.allowed) return response("Too many review requests. Try again shortly.", 429);

  let input;
  try {
    // Limit request size as well as the code field; no files or images accepted.
    const raw = await request.text();
    if (raw.length > 60000) return response("Review input is too large.", 413);
    input = codingReviewInput.parse(JSON.parse(raw));
  } catch {
    return response("Provide code and confirm permission for AI code review.", 400);
  }

  const service = createServiceClient();
  if (!(await isCandidateLiveSession(service, input.sessionId, id, userId))) return response("Live session not found.", 404);
  const { data: session, error } = await service.from("live_interview_sessions")
    .select("id,status,activated_at")
    .eq("id", input.sessionId).eq("interview_id", id).eq("user_id", userId).maybeSingle();
  if (error) return response("Could not verify Live access.", 503);
  if (!session || session.status !== "active" || !session.activated_at) return response("An activated Live session is required.", 409);

  try {
    const result = await generateText({
      model: openai(model),
      output: Output.object({ schema: codingReviewOutput }),
      system: CODING_REVIEW_SYSTEM,
      prompt: JSON.stringify({ language: input.language, focus: input.focus, code: input.code }),
      providerOptions: { openai: { store: false } },
    });
    // A review is intentionally ephemeral: do not store code in transcripts,
    // session history or app logs. The user must authorize sending it to the model.
    return NextResponse.json({ review: result.output }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return response("Code review is temporarily unavailable. Your Live session can continue.", 502);
  }
}
