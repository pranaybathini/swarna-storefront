import { describe, expect, it } from "vitest";
import { istDate, simulatedHistory, simulatedSnapshot } from "./rates";

describe("simulated market", () => {
  it("is deterministic and pinned to anchors", () => {
    const a = simulatedHistory("gold", "2024-11-20", "2024-11-27");
    const b = simulatedHistory("gold", "2024-11-01", "2024-11-27").slice(-8);
    expect(a).toEqual(b);
    expect(a.at(-1)!.value).toBe(775_000); // anchor ₹7,750/g on 2024-11-27
  });
  it("produces one point per day", () => {
    expect(simulatedHistory("silver", "2026-01-01", "2026-01-31")).toHaveLength(31);
  });
  it("keeps moving past the last anchor", () => {
    const pts = simulatedHistory("gold", "2027-01-01", "2027-01-10");
    expect(pts).toHaveLength(10);
    expect(new Set(pts.map((p) => p.value)).size).toBeGreaterThan(1);
  });
  it("snapshots are stable within a 15-minute step and derive a full board", () => {
    const s1 = simulatedSnapshot(new Date("2026-11-27T05:01:00Z"));
    const s2 = simulatedSnapshot(new Date("2026-11-27T05:14:00Z"));
    expect(s1).toEqual(s2);
    expect(s1.board["22K"]).toBeLessThan(s1.board["24K"]);
    expect(s1.board["22K"] % 100).toBe(0);
  });
  it("uses the Indian calendar date", () => {
    expect(istDate(new Date("2026-11-27T19:00:00Z"))).toBe("2026-11-28");
  });
});
