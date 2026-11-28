import { describe, expect, it } from "vitest";
import { boardFromSpot, IMPORT_DUTY } from "@/adapters/market/live";

describe("live market", () => {
  it("turns spot ₹/oz into a board rate per gram, with import duty, at reference fineness", () => {
    // ₹3,11,034.768/oz = ₹10,000/g pure. 24K is 999 fine, then + the 15% gold duty.
    const g = boardFromSpot("gold", 311_034.768);
    expect(g).toBe(Math.round(10_000 * 0.999 * (1 + IMPORT_DUTY.gold) * 100));
  });
});
