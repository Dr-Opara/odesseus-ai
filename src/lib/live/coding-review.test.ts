import { describe, expect, it } from "vitest";
import { codingReviewInput, codingReviewOutput } from "./coding-review";

const valid = { sessionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11", authorized: true, language: "Python", code: "print(1)", focus: "explain" };

describe("explicit Live Coding review", () => {
  it("accepts authorized review of supplied code", () => expect(codingReviewInput.safeParse(valid).success).toBe(true));
  it("rejects absent or false authorization", () => {
    expect(codingReviewInput.safeParse({ ...valid, authorized: false }).success).toBe(false);
    expect(codingReviewInput.safeParse({ ...valid, authorized: undefined }).success).toBe(false);
  });
  it("rejects blank and oversized code", () => {
    expect(codingReviewInput.safeParse({ ...valid, code: "   " }).success).toBe(false);
    expect(codingReviewInput.safeParse({ ...valid, code: "x".repeat(8001) }).success).toBe(false);
  });
  it("rejects session and focus spoofing or unexpected fields", () => {
    expect(codingReviewInput.safeParse({ ...valid, sessionId: "not-a-uuid" }).success).toBe(false);
    expect(codingReviewInput.safeParse({ ...valid, focus: "solve" }).success).toBe(false);
    expect(codingReviewInput.safeParse({ ...valid, captureScreen: true }).success).toBe(false);
  });
  it("bounds the response arrays", () => expect(codingReviewOutput.safeParse({ summary: "Review", observations: Array(7).fill("x"), questionsToConsider: [], caution: null }).success).toBe(false));
});
