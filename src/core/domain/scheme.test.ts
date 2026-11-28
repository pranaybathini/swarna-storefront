import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addMonths,
  bonusAmount,
  checkClosure,
  checkInstalment,
  convert,
  drawDown,
  gramsValue,
  makingWaiver,
  passbook,
  type Enrolment,
  type LedgerEntry,
  type SchemePlan,
} from "./scheme";
import { bp, perGram, rupees, type Milligrams, type Paise } from "./units";

const plan = (kind: SchemePlan["kind"], over: Partial<SchemePlan> = {}): SchemePlan => ({
  id: kind,
  name: kind,
  tagline: "",
  kind,
  purity: "22K",
  benefit:
    kind === "value"
      ? { kind: "making-waiver" }
      : kind === "weight"
        ? { kind: "bonus-instalment", count: 1 }
        : { kind: "none" },
  graceDays: 7,
  maxLate: 1,
  redeemWindowDays: 60,
  earlyClosureAfter: 3,
  tenures: kind === "value" ? [9] : kind === "weight" ? [10] : [6, 9, 11],
  minInstalment: rupees(1000),
  maxInstalment: rupees(100_000),
  step: rupees(500),
  fixedInstalment: kind !== "flexi",
  active: true,
  ...over,
});

const enrol = (
  p: SchemePlan,
  tenure: number,
  start = "2026-01-10",
  instalment = rupees(5000),
): Enrolment => ({
  id: "e1",
  number: "SW-1",
  planId: p.id,
  planName: p.name,
  userId: "u1",
  terms: {
    kind: p.kind,
    purity: p.purity,
    benefit: p.benefit,
    graceDays: p.graceDays,
    maxLate: p.maxLate,
    redeemWindowDays: p.redeemWindowDays,
    earlyClosureAfter: p.earlyClosureAfter,
  },
  instalment,
  tenureMonths: tenure,
  startDate: start,
  status: "active",
  createdAt: `${start}T05:00:00.000Z`,
});

let seq = 0;
const pay = (
  e: Enrolment,
  month: number,
  date: string,
  amount: Paise = e.instalment,
  rate?: number,
): LedgerEntry => {
  const base = {
    id: `l${seq++}`,
    enrolmentId: e.id,
    at: `${date}T06:00:00.000Z`,
    kind: "instalment" as const,
    month,
    amount,
    ref: "pay",
  };
  if (!rate) return base;
  const c = convert(amount, perGram(rate));
  return { ...base, rateSnapshotId: "r", rate: perGram(rate), mg: c.mg, residual: c.residual };
};

describe("conversion", () => {
  it("rounds grams down and keeps the remainder as cash", () => {
    // ₹5,000 at ₹12,775/g = 0.391389… g → 391 mg, costing ₹4,995.02
    const c = convert(rupees(5000), perGram(1_277_500));
    expect(c.mg).toBe(391);
    expect(c.cost + c.residual).toBe(rupees(5000));
    expect(c.residual).toBeGreaterThanOrEqual(0);
  });
  it("never credits more than was paid (property)", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1e9 }),
        fc.integer({ min: 1000, max: 5e6 }),
        (amt, rate) => {
          const c = convert(amt as Paise, perGram(rate));
          expect(c.cost).toBeLessThanOrEqual(amt);
          expect(gramsValue(c.mg, perGram(rate))).toBe(c.cost);
          expect(c.residual).toBeLessThan(rate / 1000 + 1);
        },
      ),
    );
  });
});

describe("dates", () => {
  it("clamps month-ends", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2027-12-15", 2)).toBe("2028-02-15");
  });
});

describe("value plan: 9 months, collect later with making waived", () => {
  const p = plan("value");
  const e = enrol(p, 9);
  const entries = Array.from({ length: 9 }, (_, i) => pay(e, i + 1, addMonths(e.startDate, i)));

  it("matures 9 months after the start and opens a redemption window", () => {
    const pb = passbook(e, entries, "2026-10-09");
    expect(pb.paidCount).toBe(9);
    expect(pb.cash).toBe(rupees(45_000));
    expect(pb.phase).toBe("maturing");
    const after = passbook(e, entries, "2026-10-10");
    expect(after.phase).toBe("redeemable");
    expect(after.redeemUntil).toBe("2026-12-09");
    expect(passbook(e, entries, "2026-12-10").phase).toBe("expired");
  });

  it("waives making in full within the balance, pro rata above it", () => {
    expect(makingWaiver(rupees(6000), rupees(40_000), rupees(45_000))).toBe(rupees(6000));
    expect(makingWaiver(rupees(9000), rupees(90_000), rupees(45_000))).toBe(rupees(4500));
  });

  it("forfeits the benefit after too many late instalments", () => {
    const late = entries.map((x, i) =>
      i < 2 && x.kind === "instalment"
        ? { ...x, at: `${addMonths(e.startDate, i)}`.replace(/-(\d\d)$/, "-28") + "T06:00:00.000Z" }
        : x,
    );
    expect(passbook(e, late, "2026-06-01").lateCount).toBe(2);
    expect(passbook(e, late, "2026-06-01").benefitForfeited).toBe(true);
  });
});

describe("weight plan: 10 months at each day's rate, the 11th month from the store", () => {
  const p = plan("weight");
  const e = enrol(p, 10);
  const rates = [
    1_250_000, 1_262_000, 1_240_000, 1_255_000, 1_270_000, 1_281_000, 1_275_000, 1_290_000,
    1_300_000, 1_296_000,
  ];
  const entries = rates.map((r, i) => pay(e, i + 1, addMonths(e.startDate, i), e.instalment, r));

  it("accumulates grams instalment by instalment", () => {
    const pb = passbook(e, entries, "2026-10-20");
    const expected = rates.reduce((s, r) => s + convert(rupees(5000), perGram(r)).mg, 0);
    expect(pb.mg).toBe(expected);
    expect(pb.pending.bonus).toBe(false);
  });

  it("owes the bonus instalment once the 11th month arrives", () => {
    const pb = passbook(e, entries, "2026-11-10");
    expect(pb.pending.bonus).toBe(true);
    expect(bonusAmount(e, pb)).toBe(rupees(5000));
  });
});

describe("flexi plan: any amount, gold fixed at maturity", () => {
  const p = plan("flexi");
  const e = enrol(p, 6, "2026-01-10", rupees(1000));
  const amounts = [
    rupees(2000),
    rupees(5000),
    rupees(1000),
    rupees(10_000),
    rupees(3000),
    rupees(4000),
  ];
  const entries = amounts.map((a, i) => pay(e, i + 1, addMonths(e.startDate, i), a));

  it("holds rupees until maturity, then asks for one conversion", () => {
    expect(passbook(e, entries, "2026-07-01").cash).toBe(rupees(25_000));
    expect(passbook(e, entries, "2026-07-01").pending.conversion).toBe(false);
    expect(passbook(e, entries, "2026-07-10").pending.conversion).toBe(true);
  });

  it("validates flexible amounts against the plan", () => {
    const fresh = passbook(e, [], "2026-01-10");
    expect(checkInstalment(e, p, fresh, rupees(1500), "2026-01-10")).toEqual({
      ok: true,
      month: 1,
    });
    expect(checkInstalment(e, p, fresh, rupees(1200), "2026-01-10").ok).toBe(false);
    expect(checkInstalment(e, p, fresh, rupees(500), "2026-01-10").ok).toBe(false);
  });
});

describe("rules", () => {
  const p = plan("value");
  const e = enrol(p, 9);
  it("requires the fixed amount on fixed plans", () => {
    const pb = passbook(e, [], "2026-01-10");
    expect(checkInstalment(e, p, pb, rupees(4000), "2026-01-10").ok).toBe(false);
  });
  it("opens early closure only after enough instalments", () => {
    const two = [pay(e, 1, "2026-01-10"), pay(e, 2, "2026-02-10")];
    expect(checkClosure(e, passbook(e, two, "2026-03-01"))?.code).toBe("NOT_CLOSABLE");
    const three = [...two, pay(e, 3, "2026-03-10")];
    expect(checkClosure(e, passbook(e, three, "2026-03-11"))).toBeNull();
  });
  it("marks months missed after the grace period", () => {
    const pb = passbook(e, [pay(e, 1, "2026-01-10")], "2026-02-18");
    expect(pb.months[1]?.status).toBe("missed");
    expect(passbook(e, [pay(e, 1, "2026-01-10")], "2026-02-17").months[1]?.status).toBe("due");
  });
});

describe("redemption draw-down", () => {
  it("spends cash first, then grams, never more than held", () => {
    const rate = perGram(1_300_000);
    const r = drawDown({ cash: rupees(100), mg: 5000 as Milligrams }, rupees(20_000), rate);
    expect(r.cash).toBe(rupees(100));
    expect(r.value).toBe(rupees(20_000));
    expect(r.mg).toBeLessThanOrEqual(5000);
    const all = drawDown({ cash: rupees(0), mg: 1000 as Milligrams }, rupees(50_000), rate);
    expect(all.mg).toBe(1000);
    expect(all.value).toBe(rupees(13_000));
  });
  it("bonus percent rounds to the paisa", () => {
    const p = plan("flexi", { benefit: { kind: "bonus-percent", rate: bp(250) } });
    const e = enrol(p, 6);
    expect(bonusAmount(e, { paidTotal: rupees(25_000) } as never)).toBe(rupees(625));
  });
});
