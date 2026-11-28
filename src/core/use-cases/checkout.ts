/**
 * Checkout (PRD E1–E7). The server never trusts a client price: every line is re-quoted here.
 *
 *  - A quote the visitor saw is honoured while it is valid (ADR-0003): its id names the rate
 *    snapshot it was priced on, which we can re-derive, so no quote state is stored.
 *  - Placement is idempotent on a client key, and stops with PRICE_CHANGED if the total moved.
 *  - PAN is required at or above the threshold (Rule 114B).
 *  - A matured savings scheme can pay: a value plan waives making charges (a discount on the
 *    making component, so GST falls with it) and its rupees pay; weight/flexi plans pay with
 *    their grams at today's rate.
 */
import type { Product, Variant } from "../domain/catalog";
import type { StateCode } from "../domain/gst";
import type { Address } from "../domain/identity";
import { PURITIES } from "../domain/metal";
import {
  financialYear,
  ORDER_FLOW,
  type Order,
  type OrderLine,
  type OrderStatus,
  type Payment,
} from "../domain/order";
import { quote, type Adjustment, type Breakup } from "../domain/pricing";
import { istDate, type RateSnapshot } from "../domain/rates";
import { DomainException, err, ok, type Result } from "../domain/result";
import { drawDown, makingWaiver, passbook, type Enrolment } from "../domain/scheme";
import type { Milligrams, Paise, PaisePerGram } from "../domain/units";
import { newId } from "../lib/crypto";
import type { Ctx } from "../ports";
import { saveAddress } from "./account";
import { requirePerm, requireUser } from "./guard";
import { currentRates, snapshotById } from "./rates";
import { accrue } from "./schemes";
import { getSettings } from "./settings";

export interface CartLineInput {
  productId: string;
  variantId: string;
  qty: number;
  quoteId?: string | undefined;
}

export interface PricedLine {
  productId: string;
  variantId: string;
  name: string;
  slug: string;
  sku: string;
  huid?: string;
  purity: Variant["purity"];
  detail: string;
  qty: number;
  quoteId: string;
  /** True when the visitor's earlier quote was honoured. */
  locked: boolean;
  breakup: Breakup;
}

export interface SchemeUse {
  enrolmentId: string;
  number: string;
  planName: string;
  kind: Enrolment["terms"]["kind"];
  waiver: Paise;
  credit: Paise;
  cash: Paise;
  mg: Milligrams;
  rate?: PaisePerGram;
}

export interface CartPricing {
  lines: PricedLine[];
  total: Paise;
  savings: Paise;
  scheme?: SchemeUse;
  payable: Paise;
  panRequired: boolean;
  panThreshold: Paise;
  interState: boolean;
  expiresAt: string;
  /** Lines whose earlier quote had expired and were re-priced at today's rate. */
  requoted: string[];
}

const STEP_MS = 15 * 60_000;

function detailOf(v: Variant): string {
  return `${PURITIES[v.purity].label}${v.colour ? ` ${v.colour}` : ""}${v.size ? ` · size ${v.size}` : ""}`;
}

export async function priceCart(
  ctx: Ctx,
  input: {
    lines: CartLineInput[];
    shipState?: StateCode | undefined;
    enrolmentId?: string | undefined;
  },
): Promise<Result<CartPricing>> {
  const settings = await getSettings(ctx);
  const now = ctx.clock.now();
  const { current } = await currentRates(ctx);
  const supply = {
    storeState: settings.state,
    ...(input.shipState ? { shipState: input.shipState } : {}),
  };
  const ttl = settings.quoteTtlMinutes * 60_000;

  const items: {
    product: Product;
    variant: Variant;
    qty: number;
    snap: RateSnapshot;
    locked: boolean;
  }[] = [];
  const requoted: string[] = [];
  for (const l of input.lines) {
    const product = await ctx.repos.catalog.productById(l.productId);
    const variant = product?.variants.find((v) => v.id === l.variantId);
    if (!product || !variant || !product.active)
      return err({ code: "NOT_FOUND", entity: "variant", id: l.variantId });
    if (variant.stock < l.qty && !variant.madeToOrder)
      return err({ code: "OUT_OF_STOCK", variantId: variant.id });
    let snap = current;
    let locked = false;
    const snapId = l.quoteId?.split("_")[1];
    if (snapId && snapId !== current.id) {
      const old = await snapshotById(ctx, snapId);
      // Valid if the snapshot is recent enough that a quote on it can't have expired yet.
      if (
        old &&
        Date.parse(old.at) <= now.getTime() &&
        now.getTime() - Date.parse(old.at) <= ttl + STEP_MS
      ) {
        snap = old;
        locked = true;
      } else requoted.push(variant.id);
    }
    items.push({ product, variant, qty: l.qty, snap, locked });
  }

  const priced = (adj: (i: number) => Adjustment[]) =>
    items.map((it, i) =>
      quote({
        product: it.product,
        variant: it.variant,
        rates: it.snap,
        gst: settings.gst,
        supply,
        qty: it.qty,
        adjustments: adj(i),
      }),
    );

  let breakups = priced(() => []);
  let scheme: SchemeUse | undefined;

  if (input.enrolmentId) {
    const r = await loadRedeemable(ctx, input.enrolmentId);
    if (!r.ok) return r;
    const { enrolment: e, pb } = r.value;
    if (e.terms.kind === "value" && !pb.benefitForfeited) {
      const making = breakups.reduce((s, b) => s + b.components.making, 0) as Paise;
      const exTax = breakups.reduce((s, b) => s + b.taxableTotal, 0) as Paise;
      const waiver = makingWaiver(making, exTax, pb.cash);
      // Spread the waiver over lines by their share of making; the last line takes the remainder.
      let left = waiver as number;
      const shares = breakups.map((b, i) => {
        const share =
          i === breakups.length - 1
            ? left
            : making
              ? Math.floor((waiver * b.components.making) / making)
              : 0;
        left -= share;
        return share as Paise;
      });
      breakups = priced((i) =>
        shares[i]
          ? [
              {
                id: `scheme-${e.id}`,
                label: `${e.planName}: making waived`,
                component: "making",
                amount: shares[i]!,
              },
            ]
          : [],
      );
      scheme = {
        enrolmentId: e.id,
        number: e.number,
        planName: e.planName,
        kind: "value",
        waiver,
        credit: 0 as Paise,
        cash: 0 as Paise,
        mg: 0 as Milligrams,
      };
    } else {
      scheme = {
        enrolmentId: e.id,
        number: e.number,
        planName: e.planName,
        kind: e.terms.kind,
        waiver: 0 as Paise,
        credit: 0 as Paise,
        cash: 0 as Paise,
        mg: 0 as Milligrams,
      };
    }
    const total = breakups.reduce((s, b) => s + b.total, 0) as Paise;
    const rate = current.board[e.terms.purity];
    const d = drawDown(pb, total, rate);
    scheme = { ...scheme, credit: d.value, cash: d.cash, mg: d.mg, ...(d.mg ? { rate } : {}) };
  }

  const total = breakups.reduce((s, b) => s + b.total, 0) as Paise;
  const lines: PricedLine[] = items.map((it, i) => ({
    productId: it.product.id,
    variantId: it.variant.id,
    name: it.product.name,
    slug: it.product.slug,
    sku: it.variant.sku,
    ...(it.variant.huid ? { huid: it.variant.huid } : {}),
    purity: it.variant.purity,
    detail: detailOf(it.variant),
    qty: it.qty,
    quoteId: `q_${it.snap.id}_${it.variant.id}_${it.qty}_${input.shipState ?? settings.state}`,
    locked: it.locked,
    breakup: breakups[i]!,
  }));
  const oldest = Math.min(
    ...items.map((it) => (it.locked ? Date.parse(it.snap.at) + STEP_MS : now.getTime())),
  );
  return ok({
    lines,
    total,
    savings: breakups.reduce((s, b) => s + b.savings, 0) as Paise,
    ...(scheme ? { scheme } : {}),
    payable: (total - (scheme?.credit ?? 0)) as Paise,
    panRequired: total >= settings.panThreshold,
    panThreshold: settings.panThreshold,
    interState: breakups[0]?.interState ?? false,
    expiresAt: new Date(oldest + ttl).toISOString(),
    requoted,
  });
}

async function loadRedeemable(
  ctx: Ctx,
  enrolmentId: string,
): Promise<Result<{ enrolment: Enrolment; pb: ReturnType<typeof passbook> }>> {
  const actor = ctx.actor;
  if (!actor) return err({ code: "UNAUTHENTICATED" });
  const e = await ctx.repos.schemes.enrolment(enrolmentId);
  if (!e || e.userId !== actor.userId)
    return err({ code: "NOT_FOUND", entity: "scheme", id: enrolmentId });
  await accrue(ctx, e);
  const pb = passbook(e, await ctx.repos.schemes.entries([e.id]), istDate(ctx.clock.now()));
  if (pb.phase !== "redeemable")
    return err({
      code: "CONFLICT",
      reason:
        pb.phase === "expired"
          ? "This scheme's redemption window has closed."
          : "This scheme can be redeemed once it matures.",
    });
  if (pb.cash <= 0 && pb.mg <= 0)
    return err({ code: "CONFLICT", reason: "Nothing is left on this scheme." });
  return ok({ enrolment: e, pb });
}

export interface PlaceInput {
  lines: CartLineInput[];
  shipState: StateCode;
  enrolmentId?: string | undefined;
  contact: Order["contact"];
  shipTo: Address;
  pan?: string | undefined;
  idempotencyKey: string;
  expectedTotal: number;
}

export async function placeOrder(ctx: Ctx, input: PlaceInput): Promise<Result<Order>> {
  const existing = await ctx.repos.orders.byIdempotencyKey(input.idempotencyKey);
  if (existing) return ok(existing);
  if (input.shipTo.state !== input.shipState)
    return err({ code: "VALIDATION", issues: ["shipState: must match the delivery address"] });

  const pr = await priceCart(ctx, input);
  if (!pr.ok) return pr;
  const p = pr.value;
  if (p.total !== input.expectedTotal)
    return err({
      code: "PRICE_CHANGED",
      quoteId: p.lines[0]?.quoteId ?? "",
      from: input.expectedTotal,
      to: p.total,
    });
  if (p.panRequired && !input.pan) return err({ code: "PAN_REQUIRED", threshold: p.panThreshold });

  const now = ctx.clock.now();
  const n = await ctx.repos.counters.next("order");
  const payments: Payment[] = p.scheme
    ? [
        {
          id: newId("pay", now),
          method: "scheme",
          amount: p.scheme.credit,
          status: "pending",
          ref: p.scheme.number,
          at: now.toISOString(),
          scheme: {
            enrolmentId: p.scheme.enrolmentId,
            number: p.scheme.number,
            cash: p.scheme.cash,
            mg: p.scheme.mg,
            waiver: p.scheme.waiver,
          },
        },
      ]
    : [];
  const order: Order = {
    id: newId("o", now),
    number: `SW-${istDate(now).slice(2, 4)}${String(n).padStart(4, "0")}`,
    ...(ctx.actor ? { userId: ctx.actor.userId } : {}),
    contact: input.contact,
    shipTo: JSON.parse(JSON.stringify(input.shipTo)) as Address,
    ...(input.pan ? { pan: input.pan } : {}),
    lines: p.lines.map((l): OrderLine => ({
      productId: l.productId,
      variantId: l.variantId,
      name: l.name,
      slug: l.slug,
      sku: l.sku,
      ...(l.huid ? { huid: l.huid } : {}),
      purity: l.purity,
      detail: l.detail,
      qty: l.qty,
      quoteId: l.quoteId,
      breakup: l.breakup,
    })),
    totals: {
      total: p.total,
      savings: p.savings,
      schemeCredit: (p.scheme?.credit ?? 0) as Paise,
      payable: p.payable,
    },
    payments,
    status: "pending_payment",
    timeline: [{ status: "pending_payment", at: now.toISOString() }],
    idempotencyKey: input.idempotencyKey,
    createdAt: now.toISOString(),
  };
  if (ctx.actor) await saveAddress(ctx, input.shipTo); // remembered for next time
  if (order.totals.payable === 0) return ok(await markPaid(ctx, order));
  await ctx.repos.orders.save(order);
  return ok(order);
}

async function ownOrder(ctx: Ctx, id: string): Promise<Order> {
  const o = await ctx.repos.orders.byId(id);
  const a = ctx.actor;
  const allowed =
    o && ((!!a && a.role !== "customer") || (o.userId ? o.userId === a?.userId : true));
  if (!o || !allowed) throw new DomainException({ code: "NOT_FOUND", entity: "order", id });
  return o;
}

export async function payOrder(
  ctx: Ctx,
  input: { orderId: string; method: "upi" | "card" | "netbanking"; instrument: string },
): Promise<Result<Order>> {
  const o = await ownOrder(ctx, input.orderId);
  if (o.status !== "pending_payment" && o.status !== "payment_failed") return ok(o); // already settled: idempotent
  if (o.payments.some((x) => x.method !== "scheme" && x.status === "pending")) return ok(o);
  const now = ctx.clock.now();
  const attempt = o.payments.filter((x) => x.method !== "scheme").length + 1;
  const res = await ctx.payments.charge({
    amount: o.totals.payable,
    method: input.method,
    instrument: input.instrument,
    idempotencyKey: `${o.id}:${attempt}`,
  });
  const payment: Payment = {
    id: newId("pay", now),
    method: input.method,
    amount: o.totals.payable,
    status: res.status,
    ref: res.ref,
    at: now.toISOString(),
    ...(res.failure ? { failure: res.failure } : {}),
  };
  let next: Order = { ...o, payments: [...o.payments, payment] };
  if (res.status === "succeeded") return ok(await markPaid(ctx, next));
  if (res.status === "failed") next = transition(next, "payment_failed", now, res.failure);
  await ctx.repos.orders.save(next);
  return ok(next);
}

/** Re-check a pending payment (UPI collect requests settle a little later). */
export async function refreshPayment(ctx: Ctx, input: { id: string }): Promise<Result<Order>> {
  const o = await ownOrder(ctx, input.id);
  const pending = o.payments.find((x) => x.method !== "scheme" && x.status === "pending");
  if (!pending) return ok(o);
  const res = await ctx.payments.status(pending.ref);
  if (res.status === "pending") return ok(o);
  const payments = o.payments.map((x) =>
    x.id === pending.id
      ? { ...x, status: res.status, ...(res.failure ? { failure: res.failure } : {}) }
      : x,
  );
  const next = { ...o, payments };
  if (res.status === "succeeded") return ok(await markPaid(ctx, next));
  const failed = transition(next, "payment_failed", ctx.clock.now(), res.failure);
  await ctx.repos.orders.save(failed);
  return ok(failed);
}

function transition(o: Order, to: OrderStatus, at: Date, note?: string): Order {
  if (o.status !== to && !ORDER_FLOW[o.status].includes(to))
    throw new DomainException({
      code: "CONFLICT",
      reason: `An order that is ${o.status.replace("_", " ")} can't become ${to.replace("_", " ")}.`,
    });
  return {
    ...o,
    status: to,
    timeline: [...o.timeline, { status: to, at: at.toISOString(), ...(note ? { note } : {}) }],
  };
}

/** Payment complete: draw the scheme, take the stock, number the invoice. */
async function markPaid(ctx: Ctx, o: Order): Promise<Order> {
  const now = ctx.clock.now();
  const payments = [...o.payments];
  for (const [i, p] of payments.entries()) {
    if (p.method !== "scheme" || !p.scheme || p.status === "succeeded") continue;
    const e = await ctx.repos.schemes.enrolment(p.scheme.enrolmentId);
    if (!e) continue;
    await ctx.repos.schemes.append({
      id: `${e.id}:redeem:${o.id}`,
      enrolmentId: e.id,
      at: now.toISOString(),
      kind: "redemption",
      orderId: o.id,
      cash: p.scheme.cash,
      mg: p.scheme.mg,
      value: p.amount,
      waiver: p.scheme.waiver,
    });
    const pb = passbook(e, await ctx.repos.schemes.entries([e.id]), istDate(now));
    if (pb.cash <= 0 && pb.mg <= 0)
      await ctx.repos.schemes.saveEnrolment({ ...e, status: "redeemed" });
    payments[i] = { ...p, status: "succeeded" };
  }
  for (const l of o.lines) {
    const product = await ctx.repos.catalog.productById(l.productId);
    if (!product) continue;
    const variants = product.variants.map((v) =>
      v.id === l.variantId && v.stock > 0 ? { ...v, stock: Math.max(0, v.stock - l.qty) } : v,
    );
    await ctx.repos.catalog.saveProduct({ ...product, variants });
  }
  const fy = financialYear(istDate(now));
  const inv = await ctx.repos.counters.next(`invoice-${fy}`);
  const paid = transition({ ...o, payments }, "paid", now);
  const next: Order = { ...paid, invoiceNumber: `SW/${fy}/${String(inv).padStart(6, "0")}` };
  await ctx.repos.orders.save(next);
  return next;
}

export async function getOrder(ctx: Ctx, input: { id: string }): Promise<Order> {
  return ownOrder(ctx, input.id);
}

export async function myOrders(ctx: Ctx): Promise<Order[]> {
  return ctx.actor ? ctx.repos.orders.byUser(ctx.actor.userId) : [];
}

// ── staff ────────────────────────────────────────────────────────────────────

export async function listOrders(ctx: Ctx): Promise<Order[]> {
  requirePerm(ctx, "orders.view");
  return ctx.repos.orders.list();
}

export async function advanceOrder(
  ctx: Ctx,
  input: {
    id: string;
    to: "packed" | "shipped" | "delivered" | "cancelled";
    note?: string | undefined;
  },
): Promise<Result<Order>> {
  const a = requirePerm(ctx, input.to === "cancelled" ? "orders.refund" : "orders.advance");
  const o = await ctx.repos.orders.byId(input.id);
  if (!o) return err({ code: "NOT_FOUND", entity: "order", id: input.id });
  const now = ctx.clock.now();
  let next = transition(o, input.to, now, input.note);
  // Cancelling a paid order refunds what was taken; stock goes back on the shelf.
  if (input.to === "cancelled" && (o.status === "paid" || o.status === "packed")) {
    next = {
      ...next,
      refund: {
        amount: o.totals.total,
        to: "original",
        ref: `rf_${o.number}`,
        at: now.toISOString(),
      },
    };
    await restock(ctx, o);
  }
  await ctx.repos.orders.save(next);
  await ctx.repos.audit.append({
    id: newId("a", ctx.clock.now()),
    at: ctx.clock.now().toISOString(),
    actorId: a.userId,
    action: `order.${input.to}`,
    subject: o.number,
    ...(input.note ? { detail: input.note } : {}),
  });
  return ok(next);
}

// ── returns and exchanges (OJS-X) ───────────────────────────────────────────

export async function requestReturn(
  ctx: Ctx,
  input: { id: string; kind: "return" | "exchange"; reason: string },
): Promise<Result<Order>> {
  const a = requireUser(ctx);
  const o = await ctx.repos.orders.byId(input.id);
  if (!o || o.userId !== a.userId) return err({ code: "NOT_FOUND", entity: "order", id: input.id });
  if (o.status !== "delivered")
    return err({ code: "CONFLICT", reason: "Returns open once the order has been delivered." });
  const deliveredAt =
    [...o.timeline].reverse().find((t) => t.status === "delivered")?.at ?? o.createdAt;
  const settings = await getSettings(ctx);
  const now = ctx.clock.now();
  const days = Math.floor((now.getTime() - Date.parse(deliveredAt)) / 86_400_000);
  if (days > settings.returnWindowDays)
    return err({
      code: "CONFLICT",
      reason: `The ${settings.returnWindowDays}-day return window closed ${days - settings.returnWindowDays} days ago. You can still exchange old gold at the store at today's rate.`,
    });
  const next = transition(
    o,
    "return_requested",
    now,
    `${input.kind === "exchange" ? "Exchange" : "Return"}: ${input.reason}`,
  );
  const saved: Order = {
    ...next,
    returnRequest: { kind: input.kind, reason: input.reason, at: now.toISOString() },
  };
  await ctx.repos.orders.save(saved);
  return ok(saved);
}

export async function resolveReturn(
  ctx: Ctx,
  input: { id: string; approve: boolean; note?: string | undefined },
): Promise<Result<Order>> {
  const a = requirePerm(ctx, "orders.refund");
  const o = await ctx.repos.orders.byId(input.id);
  if (!o || !o.returnRequest) return err({ code: "NOT_FOUND", entity: "return", id: input.id });
  const now = ctx.clock.now();
  const rr = {
    ...o.returnRequest,
    resolution: {
      approved: input.approve,
      at: now.toISOString(),
      by: a.userId,
      ...(input.note ? { note: input.note } : {}),
    },
  };
  let next: Order = {
    ...transition(
      o,
      input.approve ? "refunded" : "delivered",
      now,
      input.note ?? (input.approve ? "Approved after inspection" : "Declined"),
    ),
    returnRequest: rr,
  };
  if (input.approve) {
    next = {
      ...next,
      refund: {
        amount: o.totals.total,
        to: o.returnRequest.kind === "exchange" ? "credit-note" : "original",
        ref: `${o.returnRequest.kind === "exchange" ? "cn" : "rf"}_${o.number}`,
        at: now.toISOString(),
      },
    };
    await restock(ctx, o);
  }
  await ctx.repos.orders.save(next);
  await ctx.repos.audit.append({
    id: newId("a", now),
    at: now.toISOString(),
    actorId: a.userId,
    action: input.approve ? "order.refund" : "order.return.decline",
    subject: o.number,
    ...(input.note ? { detail: input.note } : {}),
  });
  return ok(next);
}

async function restock(ctx: Ctx, o: Order) {
  for (const l of o.lines) {
    const p = await ctx.repos.catalog.productById(l.productId);
    if (!p) continue;
    await ctx.repos.catalog.saveProduct({
      ...p,
      variants: p.variants.map((v) =>
        v.id === l.variantId && !v.madeToOrder ? { ...v, stock: v.stock + l.qty } : v,
      ),
    });
  }
}
