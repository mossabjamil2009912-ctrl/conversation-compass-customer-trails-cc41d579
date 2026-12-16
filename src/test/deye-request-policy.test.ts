import { describe, expect, it } from "vitest";
import { DEYE_BACKOFF_MS, deyeRateLimited, deyeRequestAllowed } from "@/lib/telemetry/deye-request-policy";

describe("Deye real-reading request policy", () => {
  it("recognizes both HTTP and provider rate limits", () => {
    expect(deyeRateLimited(429, null)).toBe(true);
    expect(deyeRateLimited(200, "too many requests")).toBe(true);
    expect(deyeRateLimited(403, "access denied")).toBe(false);
  });
  it("does not retry a throttled account until its ten-minute cooldown expires", () => {
    const now = Date.parse("2026-12-15T15:00:00Z");
    const next = new Date(now + DEYE_BACKOFF_MS).toISOString();
    expect(deyeRequestAllowed(next, now + 9 * 60_000)).toBe(false);
    expect(deyeRequestAllowed(next, now + 10 * 60_000)).toBe(true);
    expect(deyeRequestAllowed(null, now)).toBe(true);
  });
});