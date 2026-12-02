import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  applicantLiveTransport,
  LiveTransportError,
  type LiveTransport,
} from "@/lib/live/transport";

/**
 * The Live transport seam: the applicant's authenticated routes.
 */

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn().mockImplementation(async () =>
    new Response(JSON.stringify({}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The URL and parsed body of the nth fetch call. */
function call(n = 0): { url: string; body: Record<string, unknown> } {
  const [url, init] = fetchMock.mock.calls[n] as [string, RequestInit];
  return { url, body: JSON.parse(String(init.body)) as Record<string, unknown> };
}

function respondWith(payload: unknown, status = 200) {
  // A fresh Response per call: a Response body can only be read once, so
  // returning one shared instance would silently hand the second call an empty
  // body and fail in a way that looks like a transport bug.
  fetchMock.mockImplementation(async () =>
    new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json" },
    })
  );
}

describe("applicantLiveTransport", () => {
  const transport = (): LiveTransport => applicantLiveTransport("interview-1");

  it("calls the five authenticated applicant routes", async () => {
    respondWith({ sessionId: "s1", status: "prepared", sdp: "answer", id: "rt-1" });

    await transport().prepare({ captureMode: "shared_audio", consent: true });
    await transport().webrtc({ sessionId: "s1", sdp: "offer" });
    await transport().activate({ sessionId: "s1", openaiSessionId: "rt-1" });
    await transport().transcript({
      sessionId: "s1",
      itemId: "i1",
      transcript: "Tell me about yourself.",
      mode: "default",
      forceGuidance: false,
    });
    await transport().end({ sessionId: "s1" });

    const urls = fetchMock.mock.calls.map(([url]) => url);
    expect(urls).toEqual([
      "/api/interviews/interview-1/live/prepare",
      "/api/interviews/interview-1/live/webrtc",
      "/api/interviews/interview-1/live/activate",
      "/api/interviews/interview-1/live/transcript",
      "/api/interviews/interview-1/live/end",
    ]);
    // All five are POSTs. The applicant Live surface is write-only from the
    // browser's point of view; state is read by the page, not by the engine.
    for (const [, init] of fetchMock.mock.calls as [string, RequestInit][]) {
      expect(init.method).toBe("POST");
    }
  });

  it("sends the session id on every call that scopes by it", async () => {
    respondWith({ sessionId: "s1", sdp: "answer", id: "rt-1" });
    const t = transport();

    await t.webrtc({ sessionId: "s1", sdp: "offer" });
    expect(call(0).body).toEqual({ sessionId: "s1", sdp: "offer" });

    await t.activate({ sessionId: "s1", openaiSessionId: "rt-1" });
    expect(call(1).body).toEqual({ sessionId: "s1", openaiSessionId: "rt-1" });

    await t.end({ sessionId: "s1" });
    expect(call(2).body).toEqual({ sessionId: "s1" });

    await t.transcript({
      sessionId: "s1",
      itemId: "i1",
      transcript: "hello",
      mode: "default",
      forceGuidance: false,
      turnIndex: 3,
    });
    expect(call(3).body).toMatchObject({
      sessionId: "s1",
      itemId: "i1",
      transcript: "hello",
      turnIndex: 3,
    });
  });

  it("sends the capture mode and the consent the applicant route requires", async () => {
    respondWith({ sessionId: "s1" });
    await transport().prepare({ captureMode: "microphone", consent: true });
    expect(call(0).body).toEqual({ captureMode: "microphone", consent: true });
  });

  it("fails when prepare answers without a session id", async () => {
    // A 200 with no sessionId would previously have produced a session id of
    // undefined and failed much later, inside WebRTC, with a message about
    // audio. Failing at the call that is actually broken is the point.
    respondWith({ status: "prepared" });
    await expect(
      transport().prepare({ captureMode: "mixed", consent: true })
    ).rejects.toThrow(/could not prepare/i);
  });

  it("fails when webrtc answers without an SDP answer", async () => {
    respondWith({ id: "rt-1" });
    await expect(
      transport().webrtc({ sessionId: "s1", sdp: "offer" })
    ).rejects.toThrow(/could not connect/i);
  });

  it("surfaces the route's own error message and status", async () => {
    respondWith({ error: "No interview pass is available." }, 402);
    const error = await transport()
      .activate({ sessionId: "s1", openaiSessionId: "rt-1" })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(LiveTransportError);
    expect((error as LiveTransportError).status).toBe(402);
    expect((error as LiveTransportError).message).toBe("No interview pass is available.");
  });

  it("reads a nested error message shape as well as a flat one", async () => {
    respondWith({ error: { message: "Live session not found." } }, 404);
    await expect(
      transport().webrtc({ sessionId: "s1", sdp: "offer" })
    ).rejects.toThrow("Live session not found.");
  });

  it("falls back to a usable message when the body is not JSON", async () => {
    fetchMock.mockImplementation(
      async () =>
        new Response("<html>502</html>", {
          status: 502,
          headers: { "Content-Type": "text/html" },
        })
    );
    await expect(transport().end({ sessionId: "s1" })).rejects.toThrow(
      /could not end Live cleanly/i
    );
  });

  it("returns the guidance body the engine renders", async () => {
    respondWith({
      transcriptItemId: "t1",
      isQuestion: true,
      questionText: "Why this role?",
      guidance: {
        question_text: "Why this role?",
        response_text: "Because your resume shows X.",
        structure: null,
        verified_evidence: ["X"],
        caution: null,
      },
    });

    const result = await transport().transcript({
      sessionId: "s1",
      itemId: "i1",
      transcript: "Why this role?",
      mode: "default",
      forceGuidance: false,
    });

    expect(result.isQuestion).toBe(true);
    expect(result.questionText).toBe("Why this role?");
    expect(result.guidance?.response_text).toBe("Because your resume shows X.");
  });

  it("passes a refusal through with its caution and no answer", async () => {
    // The coding guard. A caution with a null response is a deliberate refusal,
    // and the engine renders the caution on its own.
    respondWith({
      transcriptItemId: "t2",
      isQuestion: true,
      questionText: "Write a function to reverse a linked list",
      guidance: {
        question_text: "Write a function to reverse a linked list",
        response_text: null,
        structure: null,
        verified_evidence: [],
        caution: "Odesseus Live does not assist with coding interviews.",
      },
    });

    const result = await transport().transcript({
      sessionId: "s1",
      itemId: "i2",
      transcript: "Write a function to reverse a linked list",
      mode: "default",
      forceGuidance: false,
    });

    expect(result.guidance?.caution).toMatch(/does not assist with coding/);
    expect(result.guidance?.response_text).toBeNull();
  });

  it("normalizes a missing question text and missing guidance to null", async () => {
    respondWith({ isQuestion: false });
    const result = await transport().transcript({
      sessionId: "s1",
      itemId: "i1",
      transcript: "...",
      mode: "default",
      forceGuidance: false,
    });
    expect(result).toEqual({
      isQuestion: false,
      questionText: null,
      guidance: null,
      guidanceUnavailable: false,
    });
  });

  it("carries guidanceUnavailable so a failed answer is not read as no question", async () => {
    // The turn was saved but the provider produced nothing. `isQuestion` is
    // false here for the same reason it is false for a remark, so without this
    // flag the two are indistinguishable and the panel goes quiet mid-interview.
    respondWith({
      transcriptItemId: "t9",
      isQuestion: false,
      guidance: null,
      guidanceUnavailable: true,
    });

    const result = await transport().transcript({
      sessionId: "s1",
      itemId: "i9",
      transcript: "Walk me through that decision.",
      mode: "default",
      forceGuidance: false,
    });

    expect(result.guidanceUnavailable).toBe(true);
    expect(result.guidance).toBeNull();
    // And it is not confused with the ordinary no-question case, which must
    // leave the flag false.
  });

  it("leaves guidanceUnavailable false when the turn simply was not a question", async () => {
    respondWith({ isQuestion: false, guidance: null });
    const result = await transport().transcript({
      sessionId: "s1",
      itemId: "i10",
      transcript: "Mm-hmm, right.",
      mode: "default",
      forceGuidance: false,
    });
    expect(result.guidanceUnavailable).toBe(false);
  });
});

describe("applicantLiveLinks", () => {
  it("keeps the destinations and the label the engine used before", async () => {
    const { applicantLiveLinks } = await import("@/lib/live/transport");
    expect(applicantLiveLinks("interview-1")).toEqual({
      analysis: "/interviews/interview-1/analysis",
      workspace: "/interviews/interview-1",
      workspaceLabel: "Back to interview workspace",
    });
  });
});
