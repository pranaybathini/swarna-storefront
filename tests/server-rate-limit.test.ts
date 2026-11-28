import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { allow } = await import("@/server/rate-limit");

describe("rate limiter", () => {
  it("allows up to the limit inside a window, then refuses", () => {
    const t = 1_000_000;
    const ok = Array.from({ length: 5 }, () => allow("a", 3, 60_000, t));
    expect(ok).toEqual([true, true, true, false, false]);
  });
  it("opens a fresh window after it elapses and keeps callers separate", () => {
    const t = 2_000_000;
    allow("b", 1, 1_000, t);
    expect(allow("b", 1, 1_000, t + 10)).toBe(false);
    expect(allow("c", 1, 1_000, t + 10)).toBe(true);
    expect(allow("b", 1, 1_000, t + 1_001)).toBe(true);
  });
});
