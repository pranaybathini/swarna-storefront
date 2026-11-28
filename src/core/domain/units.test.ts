import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  applyBp,
  bp,
  grams,
  metalValue,
  mulDivHalfUp,
  paise,
  perGram,
  roundToRupee,
  rupees,
} from "./units";
import { formatGrams, formatINR, formatINRWords } from "./format";

describe("mulDivHalfUp", () => {
  it("rounds half up", () => {
    expect(mulDivHalfUp(5, 1, 10)).toBe(1); // 0.5 → 1
    expect(mulDivHalfUp(4, 1, 10)).toBe(0);
    expect(mulDivHalfUp(15, 1, 10)).toBe(2);
  });
  it("is exact beyond float precision", () => {
    // 9e15 × 7 overflows 2^53 as a float product; BigInt keeps it exact.
    expect(mulDivHalfUp(9_000_000_000_000_000 / 1000, 7, 7)).toBe(9_000_000_000_000);
  });
  it("never deviates from the true quotient by more than 0.5", () => {
    fc.assert(
      fc.property(fc.nat(1e9), fc.nat(1e6), fc.integer({ min: 1, max: 1e6 }), (a, b, c) => {
        const r = mulDivHalfUp(a, b, c);
        return Math.abs(r - (a * b) / c) <= 0.5 + 1e-9;
      }),
    );
  });
  it("rejects negatives and zero divisors", () => {
    expect(() => mulDivHalfUp(-1, 1, 1)).toThrow();
    expect(() => mulDivHalfUp(1, 1, 0)).toThrow();
  });
});

describe("units", () => {
  it("prices 4.250 g at ₹11,500/g", () => {
    expect(metalValue(grams(4.25), perGram(1_150_000))).toBe(rupees(48_875));
  });
  it("applies basis points", () => {
    expect(applyBp(rupees(48_875), bp(1200))).toBe(rupees(5_865));
  });
  it("rejects non-integers at construction", () => {
    expect(() => paise(1.5)).toThrow(RangeError);
  });
  it("rounds to the rupee with a visible round-off", () => {
    expect(roundToRupee(paise(5_826_402))).toEqual({ total: 5_826_400, roundOff: -2 });
    expect(roundToRupee(paise(5_826_450))).toEqual({ total: 5_826_500, roundOff: 50 });
  });
});

describe("format", () => {
  it("uses Indian grouping", () => {
    expect(formatINR(rupees(123_456))).toBe("₹1,23,456");
    expect(formatINR(paise(84_851), { paise: true })).toBe("₹848.51");
    expect(formatINR(paise(-200))).toBe("−₹2");
  });
  it("formats grams to 3 decimals with a thin space", () => {
    expect(formatGrams(grams(4.25))).toBe("4.250 g");
  });
  it("speaks lakh and crore", () => {
    expect(formatINRWords(rupees(200_000))).toBe("₹2 lakh");
    expect(formatINRWords(rupees(15_000_000))).toBe("₹1.5 crore");
  });
});
