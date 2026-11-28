/**
 * Savings schemes (ADR-0005). Guest side: plans and a calculator. Member side: enrol (KYC
 * required), pay instalments, see the passbook, close early. Staff side: the book of members,
 * collections due, maturities and the store's liability.
 *
 * Accrual is lazy and idempotent: whenever an enrolment is read, any bonus or conversion it is
 * owed is appended with a deterministic id, at the rate of the day it fell due. Reading twice,
 * or from two tabs, can never credit twice.
 */
import { can, displayName, maskPhone } from "../domain/identity";
import { PURITIES } from "../domain/metal";
import { istDate } from "../domain/rates";
import { err, ok, type Result } from "../domain/result";
import {
  bonusAmount,
  checkClosure,
  checkInstalment,
  convert,
  addDays,
  addMonths,
  passbook,
  valueToday,
  type Enrolment,
  type LedgerEntry,
  type Passbook,
  type SchemePlan,
} from "../domain/scheme";
import { rupees, type Milligrams, type Paise, type PaisePerGram } from "../domain/units";
import { newId } from "../lib/crypto";
import type { Ctx } from "../ports";
import { requirePerm, requireUser } from "./guard";
import { currentRates, rateAt } from "./rates";

export async function listPlans(ctx: Ctx): Promise<SchemePlan[]> {
  const order = { value: 0, weight: 1, flexi: 2 } as const;
  return (await ctx.repos.schemes.plans())
    .filter((p) => p.active)
    .sort((a, b) => order[a.kind] - order[b.kind] || a.name.localeCompare(b.name));
}

async function planById(ctx: Ctx, id: string): Promise<SchemePlan | null> {
  return (await ctx.repos.schemes.plans()).find((p) => p.id === id) ?? null;
}

// ── calculator (guest side) ─────────────────────────────────────────────────

export interface Projection {
  planId: string;
  monthly: Paise;
  tenure: number;
  youPay: Paise;
  rate: PaisePerGram;
  rateAt: string;
  /** value plans: making charges you'd typically save on a piece worth your balance. */
  makingSaved?: Paise;
  /** weight/flexi: grams at today's rate (an estimate: each month uses its own rate). */
  mg?: Milligrams;
  bonusMg?: Milligrams;
  bonus?: Paise;
  maturesOn: string;
}

/** A typical making charge (14% of metal) for the value-plan estimate. */
const TYPICAL_MAKING_BP = 1400;

export async function calculate(
  ctx: Ctx,
  input: { planId: string; amount: number; tenure: number },
): Promise<Result<Projection>> {
  const plan = await planById(ctx, input.planId);
  if (!plan) return err({ code: "NOT_FOUND", entity: "plan", id: input.planId });
  const check = checkPlanInput(plan, input.amount, input.tenure);
  if (check) return err(check);
  const monthly = rupees(input.amount);
  const youPay = (monthly * input.tenure) as Paise;
  const { current } = await currentRates(ctx);
  const rate = current.board[plan.purity];
  const today = istDate(ctx.clock.now());
  const base = {
    planId: plan.id,
    monthly,
    tenure: input.tenure,
    youPay,
    rate,
    rateAt: current.at,
    maturesOn: addMonths(today, input.tenure),
  };
  if (plan.kind === "value") {
    return ok({
      ...base,
      makingSaved: Math.floor((youPay * TYPICAL_MAKING_BP) / (10_000 + TYPICAL_MAKING_BP)) as Paise,
    });
  }
  if (plan.kind === "weight") {
    const each = convert(monthly, rate).mg;
    const bonus =
      plan.benefit.kind === "bonus-instalment"
        ? ((monthly * plan.benefit.count) as Paise)
        : (0 as Paise);
    return ok({
      ...base,
      mg: (each * input.tenure) as Milligrams,
      bonus,
      bonusMg: convert(bonus, rate).mg,
    });
  }
  const bonus =
    plan.benefit.kind === "bonus-percent"
      ? (Math.round((youPay * plan.benefit.rate) / 10_000) as Paise)
      : (0 as Paise);
  return ok({ ...base, mg: convert((youPay + bonus) as Paise, rate).mg, bonus });
}

function checkPlanInput(plan: SchemePlan, amountRupees: number, tenure: number) {
  const amount = rupees(amountRupees);
  if (!plan.tenures.includes(tenure))
    return {
      code: "VALIDATION" as const,
      issues: [`tenure: this plan runs for ${plan.tenures.join(", ")} months`],
    };
  if (amount < plan.minInstalment || amount > plan.maxInstalment)
    return {
      code: "VALIDATION" as const,
      issues: [
        `amount: between ₹${plan.minInstalment / 100} and ₹${plan.maxInstalment / 100} a month`,
      ],
    };
  if (amount % plan.step !== 0)
    return { code: "VALIDATION" as const, issues: [`amount: in steps of ₹${plan.step / 100}`] };
  return null;
}

// ── accrual ─────────────────────────────────────────────────────────────────

/** Append whatever the enrolment is owed as of today. Safe to call any number of times. */
export async function accrue(ctx: Ctx, e: Enrolment): Promise<void> {
  const today = istDate(ctx.clock.now());
  let pb = passbook(e, await ctx.repos.schemes.entries([e.id]), today);
  if (pb.pending.bonus) {
    const at = new Date(`${pb.maturityDate}T11:00:00+05:30`);
    const snap = await rateAt(ctx, at);
    const amount = bonusAmount(e, pb);
    const entry: LedgerEntry =
      e.terms.kind === "weight"
        ? (() => {
            const rate = snap.board[e.terms.purity];
            const c = convert(amount, rate);
            return {
              id: `${e.id}:bonus`,
              enrolmentId: e.id,
              at: at.toISOString(),
              kind: "bonus",
              amount,
              note: "Store's instalment",
              rateSnapshotId: snap.id,
              rate,
              mg: c.mg,
              residual: c.residual,
            };
          })()
        : {
            id: `${e.id}:bonus`,
            enrolmentId: e.id,
            at: at.toISOString(),
            kind: "bonus",
            amount,
            note: "Store's bonus",
          };
    if (amount > 0) await ctx.repos.schemes.append(entry);
    pb = passbook(e, await ctx.repos.schemes.entries([e.id]), today);
  }
  if (pb.pending.conversion) {
    const on =
      e.status === "closed-early" && e.closedAt
        ? new Date(e.closedAt)
        : new Date(`${pb.maturityDate}T11:00:00+05:30`);
    const snap = await rateAt(ctx, on);
    const rate = snap.board[e.terms.purity];
    const c = convert(pb.cash, rate);
    await ctx.repos.schemes.append({
      id: `${e.id}:conv`,
      enrolmentId: e.id,
      at: new Date(on.getTime() + 1).toISOString(),
      kind: "conversion",
      amount: pb.cash,
      rateSnapshotId: snap.id,
      rate,
      mg: c.mg,
      residual: c.residual,
    });
  }
}

// ── member side ─────────────────────────────────────────────────────────────

export interface SchemeView {
  enrolment: Enrolment;
  passbook: Passbook;
  entries: LedgerEntry[];
  /** Today's rate for the plan's purity, and what the passbook is worth at it. */
  rate: PaisePerGram;
  valueToday: Paise;
}

async function view(ctx: Ctx, e: Enrolment, rate: PaisePerGram): Promise<SchemeView> {
  await accrue(ctx, e);
  const fresh = (await ctx.repos.schemes.enrolment(e.id)) ?? e;
  const entries = await ctx.repos.schemes.entries([e.id]);
  const pb = passbook(fresh, entries, istDate(ctx.clock.now()));
  return { enrolment: fresh, passbook: pb, entries, rate, valueToday: valueToday(pb, rate) };
}

export async function mySchemes(ctx: Ctx): Promise<SchemeView[]> {
  if (!ctx.actor) return [];
  const { current } = await currentRates(ctx);
  const list = await ctx.repos.schemes.enrolments({ userId: ctx.actor.userId });
  return Promise.all(list.map((e) => view(ctx, e, current.board[e.terms.purity])));
}

export async function myScheme(ctx: Ctx, input: { id: string }): Promise<Result<SchemeView>> {
  const a = requireUser(ctx);
  const e = await ctx.repos.schemes.enrolment(input.id);
  if (!e || (e.userId !== a.userId && a.role === "customer"))
    return err({ code: "NOT_FOUND", entity: "scheme", id: input.id });
  const { current } = await currentRates(ctx);
  return ok(await view(ctx, e, current.board[e.terms.purity]));
}

type Pay = { method: "upi" | "card" | "netbanking"; instrument: string };

async function charge(ctx: Ctx, amount: Paise, pay: Pay, key: string): Promise<Result<string>> {
  const r = await ctx.payments.charge({
    amount,
    method: pay.method,
    instrument: pay.instrument,
    idempotencyKey: key,
  });
  if (r.status === "succeeded") return ok(r.ref);
  return err({
    code: "CONFLICT",
    reason:
      r.status === "pending"
        ? "The payment is still pending with your bank. Nothing has been charged yet; please try again in a minute."
        : (r.failure ?? "The payment didn't go through."),
  });
}

async function instalmentEntry(
  ctx: Ctx,
  e: Enrolment,
  month: number,
  amount: Paise,
  ref: string,
): Promise<LedgerEntry> {
  const now = ctx.clock.now();
  const base = {
    id: `${e.id}:m${month}`,
    enrolmentId: e.id,
    at: now.toISOString(),
    kind: "instalment" as const,
    month,
    amount,
    ref,
  };
  if (e.terms.kind !== "weight") return base;
  const { current } = await currentRates(ctx);
  const rate = current.board[e.terms.purity];
  const c = convert(amount, rate);
  return { ...base, rateSnapshotId: current.id, rate, mg: c.mg, residual: c.residual };
}

export async function enrol(
  ctx: Ctx,
  input: { planId: string; amount: number; tenure: number; pay: Pay },
): Promise<Result<SchemeView>> {
  const a = requireUser(ctx);
  const user = await ctx.repos.users.byId(a.userId);
  if (!user?.kyc) return err({ code: "KYC_REQUIRED" });
  const plan = await planById(ctx, input.planId);
  if (!plan || !plan.active) return err({ code: "NOT_FOUND", entity: "plan", id: input.planId });
  const bad = checkPlanInput(plan, input.amount, input.tenure);
  if (bad) return err(bad);
  const now = ctx.clock.now();
  const today = istDate(now);
  const amount = rupees(input.amount);
  const paid = await charge(ctx, amount, input.pay, `enrol:${a.userId}:${plan.id}:${today}`);
  if (!paid.ok) return paid;
  const n = await ctx.repos.counters.next(`scheme-${plan.id}`);
  const code = plan.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const e: Enrolment = {
    id: newId("en", now),
    number: `SW-${code}-${String(n).padStart(6, "0")}`,
    planId: plan.id,
    planName: plan.name,
    userId: a.userId,
    terms: {
      kind: plan.kind,
      purity: plan.purity,
      benefit: plan.benefit,
      graceDays: plan.graceDays,
      maxLate: plan.maxLate,
      redeemWindowDays: plan.redeemWindowDays,
      earlyClosureAfter: plan.earlyClosureAfter,
    },
    instalment: plan.fixedInstalment ? amount : plan.minInstalment,
    tenureMonths: input.tenure,
    startDate: today,
    status: "active",
    createdAt: now.toISOString(),
  };
  await ctx.repos.schemes.saveEnrolment(e);
  await ctx.repos.schemes.append(await instalmentEntry(ctx, e, 1, amount, paid.value));
  const { current } = await currentRates(ctx);
  return ok(await view(ctx, e, current.board[e.terms.purity]));
}

export async function payInstalment(
  ctx: Ctx,
  input: { enrolmentId: string; amount: number; pay: Pay },
): Promise<Result<SchemeView>> {
  const a = requireUser(ctx);
  const e = await ctx.repos.schemes.enrolment(input.enrolmentId);
  if (!e || e.userId !== a.userId)
    return err({ code: "NOT_FOUND", entity: "scheme", id: input.enrolmentId });
  const plan = await planById(ctx, e.planId);
  const today = istDate(ctx.clock.now());
  const pb = passbook(e, await ctx.repos.schemes.entries([e.id]), today);
  const amount = rupees(input.amount);
  const check = checkInstalment(
    e,
    plan ?? {
      minInstalment: e.instalment,
      maxInstalment: e.instalment,
      step: e.instalment,
      fixedInstalment: true,
    },
    pb,
    amount,
    today,
  );
  if (!check.ok) return err({ code: "CONFLICT", reason: check.error.reason });
  const paid = await charge(ctx, amount, input.pay, `${e.id}:m${check.month}`);
  if (!paid.ok) {
    // Failed attempts never touch the passbook (append-only money); they're logged for the counter.
    const now = ctx.clock.now();
    await ctx.repos.audit.append({
      id: newId("a", now),
      at: now.toISOString(),
      actorId: a.userId,
      action: "scheme.payment.failed",
      subject: e.number,
      detail: `${input.amount}|${input.pay.method}|${paid.error.code === "CONFLICT" ? paid.error.reason : ""}`,
    });
    return paid;
  }
  await ctx.repos.schemes.append(await instalmentEntry(ctx, e, check.month, amount, paid.value));
  const { current } = await currentRates(ctx);
  return ok(await view(ctx, e, current.board[e.terms.purity]));
}

export async function closeEarly(ctx: Ctx, input: { id: string }): Promise<Result<SchemeView>> {
  const a = requireUser(ctx);
  const e = await ctx.repos.schemes.enrolment(input.id);
  if (!e || e.userId !== a.userId)
    return err({ code: "NOT_FOUND", entity: "scheme", id: input.id });
  const now = ctx.clock.now();
  const pb = passbook(e, await ctx.repos.schemes.entries([e.id]), istDate(now));
  const bad = checkClosure(e, pb);
  if (bad) return err({ code: "CONFLICT", reason: bad.reason });
  const closed: Enrolment = { ...e, status: "closed-early", closedAt: now.toISOString() };
  await ctx.repos.schemes.saveEnrolment(closed);
  await ctx.repos.schemes.append({
    id: `${e.id}:close`,
    enrolmentId: e.id,
    at: now.toISOString(),
    kind: "closure",
    reason: "Closed early by the member",
  });
  const { current } = await currentRates(ctx);
  return ok(await view(ctx, closed, current.board[e.terms.purity]));
}

// ── staff side ──────────────────────────────────────────────────────────────

export interface MemberRow {
  enrolmentId: string;
  number: string;
  planName: string;
  kind: Enrolment["terms"]["kind"];
  member: string;
  phone: string;
  instalment: Paise;
  paid: string;
  phase: Passbook["phase"];
  nextDue?: string;
  missed: number;
  cash: Paise;
  mg: Milligrams;
  value: Paise;
  maturityDate: string;
}

export interface SchemesOverview {
  members: MemberRow[];
  liability: {
    cash: Paise;
    mg: Milligrams;
    mgValue: Paise;
    total: Paise;
    byPlan: { planName: string; total: Paise; members: number }[];
  };
  dueThisWeek: number;
  missed: number;
  maturing30: number;
  redeemable: number;
  rate: { purity: string; value: PaisePerGram; at: string };
  plans: SchemePlan[];
}

export async function schemesOverview(ctx: Ctx): Promise<SchemesOverview> {
  const a = requirePerm(ctx, "schemes.view");
  const { current } = await currentRates(ctx);
  const today = istDate(ctx.clock.now());
  const weekOut = addDays(today, 7);
  const monthOut = addDays(today, 30);
  const enrolments = await ctx.repos.schemes.enrolments();
  for (const e of enrolments) await accrue(ctx, e);
  const entries = await ctx.repos.schemes.entries();
  const users = new Map((await ctx.repos.users.list()).map((u) => [u.id, u]));
  const members: MemberRow[] = enrolments.map((e) => {
    const pb = passbook(e, entries, today);
    const rate = current.board[e.terms.purity];
    const u = users.get(e.userId);
    return {
      enrolmentId: e.id,
      number: e.number,
      planName: e.planName,
      kind: e.terms.kind,
      member: u ? displayName(u) : "Deleted account",
      phone: u ? (can(a.role, "pii.reveal") ? u.phone : maskPhone(u.phone)) : "",
      instalment: e.instalment,
      paid: `${pb.paidCount} of ${e.tenureMonths}`,
      phase: pb.phase,
      ...(pb.nextDue ? { nextDue: pb.nextDue.due } : {}),
      missed: pb.months.filter((m) => m.status === "missed").length,
      cash: pb.cash,
      mg: pb.mg,
      value: valueToday(pb, rate),
      maturityDate: pb.maturityDate,
    };
  });
  const open = members.filter((m) => m.phase !== "redeemed" && m.phase !== "expired");
  const cash = open.reduce((s, m) => s + m.cash, 0) as Paise;
  const mg = open.reduce((s, m) => s + m.mg, 0) as Milligrams;
  const mgValue = open.reduce((s, m) => s + (m.value - m.cash), 0) as Paise;
  const byPlan = new Map<string, { planName: string; total: Paise; members: number }>();
  for (const m of open) {
    const r = byPlan.get(m.planName) ?? { planName: m.planName, total: 0 as Paise, members: 0 };
    byPlan.set(m.planName, {
      planName: m.planName,
      total: (r.total + m.value) as Paise,
      members: r.members + 1,
    });
  }
  return {
    members,
    liability: {
      cash,
      mg,
      mgValue,
      total: (cash + mgValue) as Paise,
      byPlan: [...byPlan.values()],
    },
    dueThisWeek: members.filter((m) => m.phase === "paying" && m.nextDue && m.nextDue <= weekOut)
      .length,
    missed: members.reduce((s, m) => s + m.missed, 0),
    maturing30: members.filter(
      (m) => (m.phase === "paying" || m.phase === "maturing") && m.maturityDate <= monthOut,
    ).length,
    redeemable: members.filter((m) => m.phase === "redeemable").length,
    rate: { purity: PURITIES["22K"].label, value: current.board["22K"], at: current.at },
    plans: await ctx.repos.schemes.plans(),
  };
}

export async function savePlan(
  ctx: Ctx,
  input: SchemePlan & { isNew?: boolean | undefined },
): Promise<Result<SchemePlan>> {
  const a = requirePerm(ctx, "schemes.plans");
  const { isNew, ...plan } = input;
  if (isNew && (await planById(ctx, plan.id)))
    return err({ code: "CONFLICT", reason: `A plan with the id "${plan.id}" already exists.` });
  if (plan.minInstalment > plan.maxInstalment)
    return err({
      code: "VALIDATION",
      issues: ["minInstalment: the minimum can't be above the maximum"],
    });
  if (plan.minInstalment % plan.step)
    return err({
      code: "VALIDATION",
      issues: ["step: the minimum must be a whole number of steps"],
    });
  if (plan.tenures.some((t) => t > 11))
    return err({
      code: "VALIDATION",
      issues: [
        "tenures: at most 11 months, so redemption falls within 365 days of the first instalment",
      ],
    });
  await ctx.repos.schemes.savePlan(plan);
  await ctx.repos.audit.append({
    id: newId("a", ctx.clock.now()),
    at: ctx.clock.now().toISOString(),
    actorId: a.userId,
    action: "scheme.plan.save",
    subject: plan.id,
    detail: plan.active ? "active" : "paused",
  });
  return ok(plan);
}
