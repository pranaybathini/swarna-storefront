import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { quote, summarise, type Adjustment, type QuoteInput } from "./pricing";
import { deriveBoard, PURITY_CODES, type Purity } from "./metal";
import type { RateSnapshot } from "./rates";
import { bp, grams, mg, paise, perGram, percent, rupees, type Paise } from "./units";
import type { MakingRule } from "./catalog";

const board = {
  ...deriveBoard({ gold: perGram(1_255_000), silver: perGram(16_800), platinum: perGram(470_000) }),
  "22K": perGram(1_150_000),
};
const rates: RateSnapshot = { id: "t1", at: "2026-11-27T05:00:00.000Z", source: "board", board };
const gst = { policy: "composite" as const, goodsRate: bp(300), makingRate: bp(500) };

const ring: QuoteInput = {
  product: { making: { kind: "percent", rate: percent(12) }, otherCharges: paise(0) },
  variant: {
    purity: "22K",
    netWeight: grams(4.25),
    stones: [{ kind: "ruby", count: 1, weight: 30 as never, value: rupees(3000) }],
  },
  rates,
  gst,
  supply: { storeState: "36" },
};
const offer: Adjustment = {
  id: "o1",
  label: "20% off making",
  component: "making",
  amount: rupees(1173),
};

describe("quote — the worked example in docs/03-architecture.md §5", () => {
  const b = quote({ ...ring, adjustments: [offer] });

  it("computes each component", () => {
    expect(b.components).toEqual({
      metal: rupees(48_875),
      making: rupees(5_865),
      stones: rupees(3_000),
      other: 0,
    });
    expect(b.taxableTotal).toBe(rupees(56_567));
  });
  it("rounds CGST and SGST separately (848.505 → 848.51 each)", () => {
    expect(b.taxes.map((t) => [t.kind, t.rate, t.amount])).toEqual([
      ["CGST", 150, 84_851],
      ["SGST", 150, 84_851],
    ]);
    expect(b.taxTotal).toBe(169_702);
  });
  it("rounds the total to the rupee with an explicit round-off", () => {
    expect(b.preRound).toBe(5_826_402);
    expect(b.roundOff).toBe(-2);
    expect(b.total).toBe(rupees(58_264));
    expect(b.savings).toBe(rupees(1_173));
  });
  it("switches to IGST for inter-state supply", () => {
    const igst = quote({
      ...ring,
      adjustments: [offer],
      supply: { storeState: "36", shipState: "29" },
    });
    expect(igst.interState).toBe(true);
    expect(igst.taxes).toEqual([
      { kind: "IGST", rate: 300, base: rupees(56_567), amount: 169_701 },
    ]);
  });
  it("taxes making at 5% under the itemised policy", () => {
    const it = quote({ ...ring, gst: { ...gst, policy: "itemised" } });
    const making = it.taxes.filter((t) => t.rate === 250);
    expect(making).toHaveLength(2);
    expect(making[0]!.base).toBe(rupees(5_865));
  });
});

describe("making-charge strategies", () => {
  const at = (making: MakingRule) =>
    quote({ ...ring, product: { making, otherCharges: paise(0) } }).components.making;
  it("per gram", () => expect(at({ kind: "perGram", rate: perGram(50_000) })).toBe(rupees(2_125)));
  it("flat", () => expect(at({ kind: "flat", amount: rupees(999) })).toBe(rupees(999)));
  it("tiered picks the first matching tier", () => {
    const tiers = [
      { uptoMg: mg(2000), rate: percent(20) },
      { uptoMg: mg(10_000), rate: percent(12) },
      { uptoMg: null, rate: percent(8) },
    ];
    expect(at({ kind: "tiered", tiers })).toBe(rupees(5_865));
  });
});

describe("discount clamping", () => {
  it("never discounts a component below zero", () => {
    const b = quote({
      ...ring,
      adjustments: [
        { ...offer, amount: rupees(99_999) },
        { ...offer, id: "o2" },
      ],
    });
    expect(b.taxable.making).toBe(0);
    expect(b.discounts).toHaveLength(1);
    expect(b.savings).toBe(rupees(5_865));
  });
});

// ── properties ──────────────────────────────────────────────────────────────
const purityArb = fc.constantFrom<Purity>(...PURITY_CODES);
const makingArb: fc.Arbitrary<MakingRule> = fc.oneof(
  fc.integer({ min: 0, max: 3500 }).map((r) => ({ kind: "percent", rate: bp(r) }) as const),
  fc.integer({ min: 0, max: 200_000 }).map((r) => ({ kind: "perGram", rate: perGram(r) }) as const),
  fc.integer({ min: 0, max: 5_000_000 }).map((a) => ({ kind: "flat", amount: paise(a) }) as const),
);
const inputArb = fc.record({
  purity: purityArb,
  weight: fc.integer({ min: 100, max: 250_000 }),
  stones: fc.integer({ min: 0, max: 50_000_000 }),
  other: fc.integer({ min: 0, max: 500_000 }),
  making: makingArb,
  qty: fc.integer({ min: 1, max: 5 }),
  policy: fc.constantFrom("composite" as const, "itemised" as const),
  ship: fc.constantFrom(undefined, "36" as const, "29" as const, "27" as const),
  discounts: fc.array(
    fc.record({
      component: fc.constantFrom("metal", "making", "stones", "other" as const),
      amount: fc.integer({ min: 0, max: 10_000_000 }),
    }),
    { maxLength: 4 },
  ),
});
type Gen = typeof inputArb extends fc.Arbitrary<infer T> ? T : never;

function toInput(x: Gen): QuoteInput {
  return {
    product: { making: x.making, otherCharges: paise(x.other) },
    variant: {
      purity: x.purity,
      netWeight: mg(x.weight),
      stones: x.stones
        ? [{ kind: "diamond", count: 1, weight: 10 as never, value: paise(x.stones) }]
        : [],
    },
    rates,
    gst: { ...gst, policy: x.policy },
    supply: { storeState: "36", ...(x.ship ? { shipState: x.ship } : {}) },
    adjustments: x.discounts.map((d, i) => ({
      id: `d${i}`,
      label: "d",
      component: d.component,
      amount: paise(d.amount),
    })),
    qty: x.qty,
  };
}

describe("quote invariants (property-based)", () => {
  it("holds for arbitrary inputs", () => {
    fc.assert(
      fc.property(inputArb, (x) => {
        const b = quote(toInput(x));
        const sum = (o: Record<string, Paise>) => Object.values(o).reduce((s, v) => s + v, 0);
        expect(b.total).toBeGreaterThanOrEqual(0);
        expect(b.total % 100).toBe(0);
        expect(Math.abs(b.roundOff)).toBeLessThanOrEqual(50);
        expect(b.preRound).toBe(b.taxableTotal + b.taxTotal);
        expect(b.taxableTotal).toBe(sum(b.components) - b.savings);
        for (const c of ["metal", "making", "stones", "other"] as const)
          expect(b.taxable[c]).toBeGreaterThanOrEqual(0);
        expect(b.savings).toBeLessThanOrEqual(sum(b.components));
      }),
      { numRuns: 500 },
    );
  });

  it("intra- and inter-state tax differ by at most 1 paisa per rate group", () => {
    fc.assert(
      fc.property(inputArb, (x) => {
        const intra = quote({ ...toInput(x), supply: { storeState: "36", shipState: "36" } });
        const inter = quote({ ...toInput(x), supply: { storeState: "36", shipState: "29" } });
        return Math.abs(intra.taxTotal - inter.taxTotal) <= 2;
      }),
    );
  });

  it("is deterministic", () => {
    fc.assert(
      fc.property(
        inputArb,
        (x) => JSON.stringify(quote(toInput(x))) === JSON.stringify(quote(toInput(x))),
      ),
    );
  });
});

describe("summarise", () => {
  it("adds lines and re-rounds once", () => {
    const a = quote(ring);
    const s = summarise([a, a]);
    expect(s.preRound).toBe(a.preRound * 2);
    expect(s.total % 100).toBe(0);
  });
});
