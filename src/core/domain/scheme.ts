/**
 * Savings schemes (ADR-0005): advances against a future jewellery purchase, of three kinds.
 *
 *   value   fixed ₹ each month; at maturity the balance buys jewellery with making charges waived
 *   weight  fixed ₹ each month, each converted to grams at that day's rate; the store adds a bonus
 *           instalment at maturity, converted at the rate on that date
 *   flexi   any amount each month; at maturity the whole balance converts at that day's rate
 *
 * Everything here is pure. The ledger is append-only, and the passbook is a fold over it, so a
 * balance can always be explained entry by entry. All money is integer paise and all metal is
 * integer milligrams (ADR-0002). Conversions round *down* to the milligram: the store never
 * credits gold it wasn't paid for, and the paise left over stay on the passbook as cash.
 */
import type { Purity } from "./metal";
import { istDate } from "./rates";
import type { BasisPoints, Milligrams, Paise, PaisePerGram } from "./units";

export type PlanKind = "value" | "weight" | "flexi";

export type Benefit =
  /** Making charges waived on jewellery worth up to the scheme's value. */
  | { kind: "making-waiver" }
  /** The store adds `count` instalments at maturity (converted at that date's rate). */
  | { kind: "bonus-instalment"; count: number }
  /** The store adds a share of the balance at maturity. */
  | { kind: "bonus-percent"; rate: BasisPoints }
  | { kind: "none" };

/** The contract terms an enrolment is bound by. Copied onto the enrolment at sign-up, so an
 *  owner editing a plan later never changes what an existing member agreed to. */
export interface SchemeTerms {
  kind: PlanKind;
  purity: Purity;
  benefit: Benefit;
  graceDays: number;
  /** More late instalments than this forfeits the benefit. */
  maxLate: number;
  redeemWindowDays: number;
  /** Early closure is allowed once this many instalments are paid. */
  earlyClosureAfter: number;
}

export interface SchemePlan extends SchemeTerms {
  id: string;
  name: string;
  tagline: string;
  /** Allowed tenures in months (≤ 11, so redemption stays within the 365-day advance rule). */
  tenures: number[];
  minInstalment: Paise;
  maxInstalment: Paise;
  /** Instalments move in steps of this amount (₹500 → 50_000 paise). */
  step: Paise;
  /** value/weight: the same amount every month. flexi: any amount within min..max. */
  fixedInstalment: boolean;
  active: boolean;
}

export type EnrolmentStatus = "active" | "closed-early" | "redeemed";

export interface Enrolment {
  id: string;
  /** Human reference on the passbook, e.g. "SW-SN-000123". */
  number: string;
  planId: string;
  planName: string;
  userId: string;
  terms: SchemeTerms;
  /** The monthly amount (fixed plans) or the minimum (flexi). */
  instalment: Paise;
  tenureMonths: number;
  /** IST calendar date of the first instalment, YYYY-MM-DD. */
  startDate: string;
  status: EnrolmentStatus;
  createdAt: string;
  closedAt?: string;
}

interface Conversion {
  rateSnapshotId: string;
  rate: PaisePerGram;
  mg: Milligrams;
  /** Paise of `amount` the converted grams didn't use. */
  residual: Paise;
}

export type LedgerEntry = { id: string; enrolmentId: string; at: string } & (
  | ({ kind: "instalment"; month: number; amount: Paise; ref: string } & Partial<Conversion>)
  | ({ kind: "bonus"; amount: Paise; note: string } & Partial<Conversion>)
  | ({ kind: "conversion"; amount: Paise } & Conversion)
  | {
      kind: "redemption";
      orderId: string;
      cash: Paise;
      mg: Milligrams;
      value: Paise;
      waiver: Paise;
    }
  | { kind: "closure"; reason: string }
);

// ── dates (IST calendar dates as YYYY-MM-DD strings) ─────────────────────────

const DAY = 86_400_000;
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}
/** Same day-of-month `months` later, clamped to the month's length (31 Jan + 1 → 28/29 Feb). */
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

// ── conversion ───────────────────────────────────────────────────────────────

/** Grams an amount buys at a per-gram rate, rounded down to the milligram. */
export function convert(
  amount: Paise,
  rate: PaisePerGram,
): { mg: Milligrams; cost: Paise; residual: Paise } {
  if (rate <= 0) throw new RangeError("rate must be positive");
  const mg = Number((BigInt(amount) * 1000n) / BigInt(rate));
  const cost = Number((BigInt(mg) * BigInt(rate)) / 1000n);
  return { mg: mg as Milligrams, cost: cost as Paise, residual: (amount - cost) as Paise };
}

/** Value of grams at a rate, rounded down to the paisa (what the store will credit). */
export const gramsValue = (m: Milligrams, rate: PaisePerGram): Paise =>
  Number((BigInt(m) * BigInt(rate)) / 1000n) as Paise;

// ── the passbook ─────────────────────────────────────────────────────────────

/** due = open now (including the grace days); missed = grace has passed unpaid. */
export type MonthStatus = "paid" | "paid-late" | "due" | "missed" | "upcoming";

export interface MonthLine {
  month: number;
  due: string;
  graceEnd: string;
  status: MonthStatus;
  entry?: Extract<LedgerEntry, { kind: "instalment" }>;
}

export type Phase = "paying" | "maturing" | "redeemable" | "expired" | "redeemed";

export interface Passbook {
  months: MonthLine[];
  paidCount: number;
  paidTotal: Paise;
  lateCount: number;
  /** Unconverted rupees held for the member (value plans, flexi before maturity, residuals). */
  cash: Paise;
  /** Grams held for the member. */
  mg: Milligrams;
  bonusPaid: Paise;
  benefitForfeited: boolean;
  maturityDate: string;
  redeemFrom: string;
  redeemUntil: string;
  phase: Phase;
  nextDue?: { month: number; due: string; amount: Paise };
  /** Accruals the ledger is owed as of today (applied lazily by the use case). */
  pending: { bonus: boolean; conversion: boolean };
}

export function passbook(e: Enrolment, entries: readonly LedgerEntry[], today: string): Passbook {
  const own = entries
    .filter((x) => x.enrolmentId === e.id)
    .sort((a, b) => a.at.localeCompare(b.at));
  const paid = new Map<number, Extract<LedgerEntry, { kind: "instalment" }>>();
  let cash = 0;
  let mg = 0;
  let bonusPaid = 0;
  let converted = false;
  let bonused = false;
  let redeemed = false;
  for (const x of own) {
    switch (x.kind) {
      case "instalment":
        paid.set(x.month, x);
        if (x.mg !== undefined) {
          mg += x.mg;
          cash += x.residual ?? 0;
        } else cash += x.amount;
        break;
      case "bonus":
        bonused = true;
        bonusPaid += x.amount;
        if (x.mg !== undefined) {
          mg += x.mg;
          cash += x.residual ?? 0;
        } else cash += x.amount;
        break;
      case "conversion":
        converted = true;
        cash -= x.amount;
        mg += x.mg;
        cash += x.residual;
        break;
      case "redemption":
        redeemed = true;
        cash -= x.cash;
        mg -= x.mg;
        break;
      case "closure":
        break;
    }
  }

  const months: MonthLine[] = [];
  let lateCount = 0;
  let nextDue: Passbook["nextDue"];
  for (let k = 1; k <= e.tenureMonths; k++) {
    const due = addMonths(e.startDate, k - 1);
    const graceEnd = addDays(due, e.terms.graceDays);
    const entry = paid.get(k);
    let status: MonthStatus;
    if (entry) {
      const late = istDate(new Date(entry.at)) > graceEnd;
      if (late) lateCount++;
      status = late ? "paid-late" : "paid";
    } else if (today < due) status = "upcoming";
    else if (today <= graceEnd) status = "due";
    else {
      status = "missed";
      lateCount++;
    }
    if (!entry && !nextDue && e.status === "active")
      nextDue = { month: k, due, amount: e.instalment };
    months.push({ month: k, due, graceEnd, status, ...(entry ? { entry } : {}) });
  }
  const paidCount = paid.size;
  const paidTotal = [...paid.values()].reduce((s, x) => s + x.amount, 0);

  const maturityDate = addMonths(e.startDate, e.tenureMonths);
  const closedOn = e.status === "closed-early" && e.closedAt ? e.closedAt.slice(0, 10) : undefined;
  const redeemFrom = closedOn ?? maturityDate;
  const redeemUntil = addDays(redeemFrom, e.terms.redeemWindowDays);
  const benefitForfeited =
    e.status === "closed-early" ||
    lateCount > e.terms.maxLate ||
    (today >= maturityDate && paidCount < e.tenureMonths);

  let phase: Phase;
  if (e.status === "redeemed" || (redeemed && cash <= 0 && mg <= 0)) phase = "redeemed";
  else if (today > redeemUntil) phase = "expired";
  else if (today >= redeemFrom) phase = "redeemable";
  else if (paidCount >= e.tenureMonths) phase = "maturing";
  else phase = "paying";

  const reachedMaturity = today >= maturityDate && e.status === "active";
  const pending = {
    bonus:
      reachedMaturity &&
      !bonused &&
      !benefitForfeited &&
      e.terms.benefit.kind !== "none" &&
      e.terms.benefit.kind !== "making-waiver",
    conversion:
      e.terms.kind === "flexi" &&
      !converted &&
      (reachedMaturity || e.status === "closed-early") &&
      cash > 0,
  };

  return {
    months,
    paidCount,
    paidTotal: paidTotal as Paise,
    lateCount,
    cash: cash as Paise,
    mg: mg as Milligrams,
    bonusPaid: bonusPaid as Paise,
    benefitForfeited,
    maturityDate,
    redeemFrom,
    redeemUntil,
    phase,
    ...(phase === "paying" && nextDue ? { nextDue } : {}),
    pending,
  };
}

// ── rules ────────────────────────────────────────────────────────────────────

export type SchemeRuleError =
  | { code: "NOT_PAYABLE"; reason: string }
  | { code: "AMOUNT"; reason: string }
  | { code: "NOT_CLOSABLE"; reason: string };

/** Validate an instalment; returns the month it pays for. */
export function checkInstalment(
  e: Enrolment,
  plan: Pick<SchemePlan, "minInstalment" | "maxInstalment" | "step" | "fixedInstalment">,
  pb: Passbook,
  amount: Paise,
  today: string,
): { ok: true; month: number } | { ok: false; error: SchemeRuleError } {
  if (e.status !== "active")
    return {
      ok: false,
      error: { code: "NOT_PAYABLE", reason: "This scheme is no longer active." },
    };
  if (!pb.nextDue)
    return {
      ok: false,
      error: { code: "NOT_PAYABLE", reason: "Every instalment is already paid." },
    };
  if (today >= pb.maturityDate)
    return {
      ok: false,
      error: {
        code: "NOT_PAYABLE",
        reason: "The scheme has matured; no more instalments can be paid.",
      },
    };
  if (pb.nextDue.due > addDays(today, 31))
    return {
      ok: false,
      error: { code: "NOT_PAYABLE", reason: "The next instalment isn't open yet." },
    };
  if (plan.fixedInstalment) {
    if (amount !== e.instalment)
      return {
        ok: false,
        error: { code: "AMOUNT", reason: "This plan takes the same amount every month." },
      };
  } else {
    if (amount < plan.minInstalment || amount > plan.maxInstalment)
      return { ok: false, error: { code: "AMOUNT", reason: "Outside this plan's monthly range." } };
    if (amount % plan.step !== 0)
      return {
        ok: false,
        error: { code: "AMOUNT", reason: "Amounts move in fixed steps on this plan." },
      };
  }
  return { ok: true, month: pb.nextDue.month };
}

export function checkClosure(e: Enrolment, pb: Passbook): SchemeRuleError | null {
  if (e.status !== "active") return { code: "NOT_CLOSABLE", reason: "This scheme is not active." };
  if (pb.phase !== "paying")
    return {
      code: "NOT_CLOSABLE",
      reason: "All instalments are paid; wait for maturity to keep the benefit.",
    };
  if (pb.paidCount < e.terms.earlyClosureAfter)
    return {
      code: "NOT_CLOSABLE",
      reason: `Early closure opens after ${e.terms.earlyClosureAfter} instalments.`,
    };
  return null;
}

/** The store's bonus at maturity, in rupees (before conversion). */
export function bonusAmount(e: Enrolment, pb: Passbook): Paise {
  const b = e.terms.benefit;
  if (b.kind === "bonus-instalment") return (e.instalment * b.count) as Paise;
  if (b.kind === "bonus-percent")
    return Number((BigInt(pb.paidTotal) * BigInt(b.rate) + 5000n) / 10000n) as Paise;
  return 0 as Paise;
}

/** What the passbook is worth today. */
export const valueToday = (pb: Pick<Passbook, "cash" | "mg">, rate: PaisePerGram): Paise =>
  (pb.cash + gramsValue(pb.mg, rate)) as Paise;

/**
 * Spend up to `need` from the passbook: rupees first, then grams (rounded up to the milligram
 * so the order is fully covered, but never more than is held).
 */
export function drawDown(
  pb: Pick<Passbook, "cash" | "mg">,
  need: Paise,
  rate: PaisePerGram,
): { cash: Paise; mg: Milligrams; value: Paise } {
  const cash = Math.min(pb.cash, need);
  const rest = need - cash;
  if (rest <= 0) return { cash: cash as Paise, mg: 0 as Milligrams, value: cash as Paise };
  const wantMg = Number((BigInt(rest) * 1000n + BigInt(rate) - 1n) / BigInt(rate));
  const m = Math.min(pb.mg, wantMg);
  const value = Math.min(need, cash + gramsValue(m as Milligrams, rate));
  return { cash: cash as Paise, mg: m as Milligrams, value: value as Paise };
}

/**
 * Value plans: making charges are waived on jewellery worth up to the scheme value. Buying
 * within the balance waives all of it; buying more waives the share the scheme covers.
 */
export function makingWaiver(making: Paise, orderValueExTax: Paise, schemeValue: Paise): Paise {
  if (orderValueExTax <= 0 || making <= 0) return 0 as Paise;
  if (schemeValue >= orderValueExTax) return making;
  return Number((BigInt(making) * BigInt(schemeValue)) / BigInt(orderValueExTax)) as Paise;
}
