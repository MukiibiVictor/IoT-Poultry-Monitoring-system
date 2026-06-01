import { describe, it, expect, beforeEach, vi } from "vitest";
import { checkRateLimit } from "./services/rateLimiter";

// Use fake timers so we can control time
beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("checkRateLimit", () => {
  it("allows requests under the limit", () => {
    for (let i = 0; i < 5; i++) {
      expect(checkRateLimit("device-a", 10, 60_000)).toBe(true);
    }
  });

  it("blocks requests that exceed the limit", () => {
    for (let i = 0; i < 10; i++) {
      checkRateLimit("device-b", 10, 60_000);
    }
    expect(checkRateLimit("device-b", 10, 60_000)).toBe(false);
  });

  it("isolates limits per key", () => {
    for (let i = 0; i < 10; i++) {
      checkRateLimit("device-c", 10, 60_000);
    }
    // device-d should still be allowed
    expect(checkRateLimit("device-d", 10, 60_000)).toBe(true);
  });

  it("resets after the window expires", () => {
    for (let i = 0; i < 10; i++) {
      checkRateLimit("device-e", 10, 60_000);
    }
    expect(checkRateLimit("device-e", 10, 60_000)).toBe(false);

    // Advance time past the window
    vi.advanceTimersByTime(61_000);

    expect(checkRateLimit("device-e", 10, 60_000)).toBe(true);
  });
});
