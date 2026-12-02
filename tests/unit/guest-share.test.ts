import { describe, expect, it } from "vitest";
import {
  GUEST_SHARE_SOURCE,
  NON_GUEST_INTERVIEW_FILTER,
  isGuestShareInterview,
} from "@/lib/interviews/guest-share";

describe("guest interview marking (2O)", () => {
  it("identifies guest-share rows by source", () => {
    expect(isGuestShareInterview({ source: GUEST_SHARE_SOURCE })).toBe(true);
    expect(isGuestShareInterview({ source: "manual" })).toBe(false);
    expect(isGuestShareInterview({ source: null })).toBe(false);
  });

  it("exposes a null-safe exclusion filter for candidate reads", () => {
    expect(NON_GUEST_INTERVIEW_FILTER).toContain("guest_share_link");
    expect(NON_GUEST_INTERVIEW_FILTER).toContain("is.null");
  });
});
