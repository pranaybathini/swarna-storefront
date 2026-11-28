/**
 * The store's operations surface (PRD I, docs/07): products, inventory, rate impact and
 * scheduling, payments, reports and the day's dashboard. Every price here comes from the same
 * `quote()` the storefront and checkout use, so a staff preview can never disagree with a buyer.
 */
import { primaryVariant, type Product, type Variant } from "../domain/catalog";
import { can, displayName, maskEmail, maskPhone, type Role } from "../domain/identity";
import { deriveBoard, PURITIES, type Purity } from "../domain/metal";
import type { Order, PayMethod } from "../domain/order";
import { quote } from "../domain/pricing";
import { istDate, type RateSnapshot } from "../domain/rates";
import { err, ok, type Result } from "../domain/result";
import { addDays, passbook, type Enrolment, type Phase } from "../domain/scheme";
import { rupees, type Milligrams, type Paise, type PaisePerGram } from "../domain/units";
import { newId } from "../lib/crypto";
import type { Ctx } from "../ports";
import { audit } from "./admin";
import { requirePerm } from "./guard";
import { currentRates } from "./rates";
import { accrue, schemesOverview } from "./schemes";
import { getSettings } from "./settings";

const DAY = 86_400_000;
const SETTLED = new Set<Order["status"]>([
  "paid",
  "packed",
  "shipped",
  "delivered",
  "return_requested",
]);

async function pricer(ctx: Ctx, board?: RateSnapshot) {
  const [{ current }, settings] = await Promise.all([currentRates(ctx), getSettings(ctx)]);
  const rates = board ?? current;
  return (p: Product, v: Variant) =>
    quote({
      product: p,
      variant: v,
      rates,
      gst: settings.gst,
      supply: { storeState: settings.state },
    }).total;
}

// ── products ────────────────────────────────────────────────────────────────

export interface ProductRow {
  id: string;
  slug: string;
  name: string;
  categoryId: string;
  active: boolean;
  purity: Purity;
  variants: number;
  stock: number;
  madeToOrder: boolean;
  netWeight: Milligrams;
  price: Paise;
  hasPhotos: boolean;
  createdAt: string;
}

export async function adminProducts(ctx: Ctx): Promise<ProductRow[]> {
  requirePerm(ctx, "products.view");
  const [products, price] = await Promise.all([ctx.repos.catalog.products(), pricer(ctx)]);
  return products
    .map((p) => {
      const v = primaryVariant(p);
      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        categoryId: p.categoryId,
        active: p.active,
        purity: v.purity,
        variants: p.variants.length,
        stock: p.variants.reduce((s, x) => s + x.stock, 0),
        madeToOrder: p.variants.every((x) => x.madeToOrder),
        netWeight: v.netWeight,
        price: price(p, v),
        hasPhotos: !!p.images?.length,
        createdAt: p.createdAt,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function adminProduct(ctx: Ctx, input: { id: string }): Promise<Result<Product>> {
  requirePerm(ctx, "products.view");
  const p = await ctx.repos.catalog.productById(input.id);
  return p ? ok(p) : err({ code: "NOT_FOUND", entity: "product", id: input.id });
}

export type ProductInput = Omit<Product, "id" | "createdAt" | "popularity" | "variants"> & {
  id?: string | undefined;
  variants: (Omit<Variant, "id"> & { id?: string | undefined })[];
};

export async function saveProduct(ctx: Ctx, input: ProductInput): Promise<Result<Product>> {
  const a = requirePerm(ctx, "products.edit");
  const now = ctx.clock.now();
  const existing = input.id ? await ctx.repos.catalog.productById(input.id) : null;
  if (input.id && !existing) return err({ code: "NOT_FOUND", entity: "product", id: input.id });

  const issues: string[] = [];
  const bySlug = await ctx.repos.catalog.productBySlug(input.slug);
  if (bySlug && bySlug.id !== existing?.id)
    issues.push(`slug: "${input.slug}" is already used by ${bySlug.name}`);
  const cats = await ctx.repos.catalog.categories();
  if (!cats.some((c) => c.id === input.categoryId)) issues.push("categoryId: choose a category");
  const others = (await ctx.repos.catalog.products()).filter((p) => p.id !== existing?.id);
  const taken = new Set(others.flatMap((p) => p.variants.map((v) => v.sku)));
  const skus = new Set<string>();
  input.variants.forEach((v, i) => {
    if (v.netWeight > v.grossWeight)
      issues.push(`variants.${i}.netWeight: net weight can't exceed gross weight`);
    if (taken.has(v.sku) || skus.has(v.sku))
      issues.push(`variants.${i}.sku: ${v.sku} is already in use`);
    skus.add(v.sku);
    if (PURITIES[v.purity].metal !== "gold" && v.colour)
      issues.push(`variants.${i}.colour: colour applies to gold only`);
  });
  if (issues.length) return err({ code: "VALIDATION", issues });

  const id = existing?.id ?? newId("p", now);
  const product: Product = {
    ...input,
    id,
    createdAt: existing?.createdAt ?? now.toISOString(),
    popularity: existing?.popularity ?? 0,
    variants: input.variants.map((v, i) => ({
      ...v,
      id: v.id ?? existing?.variants[i]?.id ?? `${id}-v${i + 1}`,
    })),
  };
  await ctx.repos.catalog.saveProduct(product);
  await audit(
    ctx,
    a.userId,
    existing ? "product.update" : "product.create",
    product.name,
    product.active ? "live" : "draft",
  );
  return ok(product);
}

// ── inventory ───────────────────────────────────────────────────────────────

export interface StockRow {
  productId: string;
  variantId: string;
  name: string;
  sku: string;
  purity: Purity;
  size?: string;
  netWeight: Milligrams;
  stock: number;
  madeToOrder: boolean;
  /** Metal at today's rate × stock: what the shelf is worth in metal alone. */
  metalValue: Paise;
  active: boolean;
}

export async function inventory(ctx: Ctx): Promise<StockRow[]> {
  requirePerm(ctx, "products.view");
  const [{ current }, products] = await Promise.all([
    currentRates(ctx),
    ctx.repos.catalog.products(),
  ]);
  return products.flatMap((p) =>
    p.variants.map((v) => ({
      productId: p.id,
      variantId: v.id,
      name: p.name,
      sku: v.sku,
      purity: v.purity,
      ...(v.size ? { size: v.size } : {}),
      netWeight: v.netWeight,
      stock: v.stock,
      madeToOrder: v.madeToOrder,
      metalValue: Math.round((v.netWeight * current.board[v.purity] * v.stock) / 1000) as Paise,
      active: p.active,
    })),
  );
}

export async function adjustStock(
  ctx: Ctx,
  input: { productId: string; variantId: string; stock: number; reason: string },
): Promise<Result<StockRow[]>> {
  const a = requirePerm(ctx, "inventory.adjust");
  const p = await ctx.repos.catalog.productById(input.productId);
  const v = p?.variants.find((x) => x.id === input.variantId);
  if (!p || !v) return err({ code: "NOT_FOUND", entity: "variant", id: input.variantId });
  await ctx.repos.catalog.saveProduct({
    ...p,
    variants: p.variants.map((x) => (x.id === v.id ? { ...x, stock: input.stock } : x)),
  });
  await audit(
    ctx,
    a.userId,
    "stock.adjust",
    v.sku,
    `${v.stock} → ${input.stock} · ${input.reason}`,
  );
  return ok(await inventory(ctx));
}

// ── rates: impact, schedule, history ────────────────────────────────────────

export interface ImpactRow {
  productId: string;
  slug: string;
  name: string;
  sku: string;
  purity: Purity;
  netWeight: Milligrams;
  before: Paise;
  after: Paise;
}
export interface RateImpact {
  proposed: RateSnapshot["board"];
  current: RateSnapshot["board"];
  rows: ImpactRow[];
  summary: {
    products: number;
    up: number;
    down: number;
    totalBefore: Paise;
    totalAfter: Paise;
    largest?: ImpactRow;
  };
}

/** What every live product would cost under a proposed board, priced by the real engine. */
export async function rateImpact(
  ctx: Ctx,
  input: { gold: number; silver: number; platinum: number },
): Promise<RateImpact> {
  requirePerm(ctx, "products.view");
  const { current } = await currentRates(ctx);
  const proposed: RateSnapshot = {
    id: "preview",
    at: ctx.clock.now().toISOString(),
    source: "board",
    board: deriveBoard({
      gold: rupees(input.gold),
      silver: rupees(input.silver),
      platinum: rupees(input.platinum),
    } as never),
  };
  const [now, next, products] = await Promise.all([
    pricer(ctx),
    pricer(ctx, proposed),
    ctx.repos.catalog.products(),
  ]);
  const rows = products
    .filter((p) => p.active)
    .map((p) => {
      const v = primaryVariant(p);
      return {
        productId: p.id,
        slug: p.slug,
        name: p.name,
        sku: v.sku,
        purity: v.purity,
        netWeight: v.netWeight,
        before: now(p, v),
        after: next(p, v),
      };
    })
    .sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before));
  const largest = rows[0];
  return {
    proposed: proposed.board,
    current: current.board,
    rows,
    summary: {
      products: rows.length,
      up: rows.filter((r) => r.after > r.before).length,
      down: rows.filter((r) => r.after < r.before).length,
      totalBefore: rows.reduce((s, r) => s + r.before, 0) as Paise,
      totalAfter: rows.reduce((s, r) => s + r.after, 0) as Paise,
      ...(largest ? { largest } : {}),
    },
  };
}

export interface BoardRow {
  id: string;
  at: string;
  status: "scheduled" | "live" | "past";
  gold24: PaisePerGram;
  gold22: PaisePerGram;
  gold18: PaisePerGram;
  silver: PaisePerGram;
  platinum: PaisePerGram;
  by?: string;
}

export async function rateBoards(
  ctx: Ctx,
): Promise<{ boards: BoardRow[]; feed: RateSnapshot; live: RateSnapshot }> {
  requirePerm(ctx, "products.view");
  const now = ctx.clock.now().getTime();
  const [{ current, feed }, boards, log, users] = await Promise.all([
    currentRates(ctx),
    ctx.repos.rates.boards(60),
    ctx.repos.audit.list(400),
    ctx.repos.users.list(),
  ]);
  const who = new Map(
    log
      .filter((l) => l.action.startsWith("rates."))
      .map((l) => [l.subject, users.find((u) => u.id === l.actorId)]),
  );
  return {
    feed,
    live: current,
    boards: boards.map((b) => {
      const u = who.get(b.id);
      return {
        id: b.id,
        at: b.at,
        status: Date.parse(b.at) > now ? "scheduled" : b.id === current.id ? "live" : "past",
        gold24: b.board["24K"],
        gold22: b.board["22K"],
        gold18: b.board["18K"],
        silver: b.board.S999,
        platinum: b.board.PT950,
        ...(u ? { by: displayName(u) } : {}),
      };
    }),
  };
}

export async function cancelBoard(
  ctx: Ctx,
  input: { id: string },
): Promise<Result<{ id: string }>> {
  const a = requirePerm(ctx, "rates.publish");
  const b = (await ctx.repos.rates.boards(60)).find((x) => x.id === input.id);
  if (!b) return err({ code: "NOT_FOUND", entity: "board", id: input.id });
  if (Date.parse(b.at) <= ctx.clock.now().getTime())
    return err({
      code: "CONFLICT",
      reason: "This board is already in force; publish a new one instead.",
    });
  await ctx.repos.rates.remove(b.id);
  await audit(ctx, a.userId, "rates.cancel", b.id);
  return ok({ id: b.id });
}

// ── payments ────────────────────────────────────────────────────────────────

export interface PaymentRow {
  id: string;
  at: string;
  kind: "order" | "instalment" | "refund";
  ref: string;
  href: string;
  customer: string;
  method: PayMethod | "credit-note" | "original";
  amount: Paise;
  status: "succeeded" | "pending" | "failed" | "refunded";
  note?: string;
}

export async function payments(ctx: Ctx): Promise<PaymentRow[]> {
  requirePerm(ctx, "payments.view");
  const [orders, enrolments, entries, users, log] = await Promise.all([
    ctx.repos.orders.list(),
    ctx.repos.schemes.enrolments(),
    ctx.repos.schemes.entries(),
    ctx.repos.users.list(),
    ctx.repos.audit.list(400),
  ]);
  const name = (id?: string) => {
    const u = id ? users.find((x) => x.id === id) : undefined;
    return u ? displayName(u) : "Guest";
  };
  const rows: PaymentRow[] = [];
  for (const o of orders) {
    for (const p of o.payments)
      rows.push({
        id: p.id,
        at: p.at,
        kind: "order",
        ref: o.number,
        href: `/admin/orders?o=${o.id}`,
        customer: o.userId ? name(o.userId) : o.contact.name,
        method: p.method,
        amount: p.amount,
        status: p.status,
        ...(p.failure ? { note: p.failure } : {}),
      });
    if (o.refund)
      rows.push({
        id: o.refund.ref,
        at: o.refund.at,
        kind: "refund",
        ref: o.number,
        href: `/admin/orders?o=${o.id}`,
        customer: o.userId ? name(o.userId) : o.contact.name,
        method: o.refund.to,
        amount: o.refund.amount,
        status: "refunded",
      });
  }
  const en = new Map(enrolments.map((e) => [e.id, e]));
  for (const x of entries) {
    if (x.kind !== "instalment") continue;
    const e = en.get(x.enrolmentId);
    rows.push({
      id: x.id,
      at: x.at,
      kind: "instalment",
      ref: e?.number ?? x.enrolmentId,
      href: `/admin/schemes?e=${x.enrolmentId}`,
      customer: name(e?.userId),
      method: x.ref.startsWith("upi") ? "upi" : x.ref.startsWith("nb") ? "netbanking" : "card",
      amount: x.amount,
      status: "succeeded",
      note: `Month ${x.month}`,
    });
  }
  for (const l of log.filter((l) => l.action === "scheme.payment.failed")) {
    const [amount, method, reason] = (l.detail ?? "").split("|");
    rows.push({
      id: l.id,
      at: l.at,
      kind: "instalment",
      ref: l.subject,
      href: "/admin/schemes",
      customer: name(l.actorId),
      method: (method as PayMethod) || "upi",
      amount: rupees(Number(amount) || 0),
      status: "failed",
      ...(reason ? { note: reason } : {}),
    });
  }
  return rows.sort((a, b) => b.at.localeCompare(a.at));
}

// ── customer profile ────────────────────────────────────────────────────────

export interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: Role;
  since: string;
  kyc: boolean;
  city?: string;
  orders: {
    id: string;
    number: string;
    at: string;
    status: Order["status"];
    total: Paise;
    items: string;
  }[];
  schemes: {
    id: string;
    number: string;
    plan: string;
    paid: string;
    phase: Phase;
    paidTotal: Paise;
  }[];
  lifetime: Paise;
}

export async function customerProfile(
  ctx: Ctx,
  input: { id: string },
): Promise<Result<CustomerProfile>> {
  const a = requirePerm(ctx, "customers.view");
  const u = await ctx.repos.users.byId(input.id);
  if (!u) return err({ code: "NOT_FOUND", entity: "user", id: input.id });
  const today = istDate(ctx.clock.now());
  const [orders, enrolments] = await Promise.all([
    ctx.repos.orders.byUser(u.id),
    ctx.repos.schemes.enrolments({ userId: u.id }),
  ]);
  for (const e of enrolments) await accrue(ctx, e);
  const entries = await ctx.repos.schemes.entries(enrolments.map((e) => e.id));
  const email = u.kyc?.email ?? u.email ?? "";
  const reveal = can(a.role, "pii.reveal");
  const city = u.kyc?.address.city ?? u.addresses[0]?.city;
  return ok({
    id: u.id,
    name: displayName(u),
    phone: reveal ? u.phone : maskPhone(u.phone),
    email: email && !reveal ? maskEmail(email) : email,
    role: u.role,
    since: u.createdAt,
    kyc: !!u.kyc,
    ...(city ? { city } : {}),
    orders: orders
      .sort((x, y) => y.createdAt.localeCompare(x.createdAt))
      .map((o) => ({
        id: o.id,
        number: o.number,
        at: o.createdAt,
        status: o.status,
        total: o.totals.total,
        items: o.lines.map((l) => l.name).join(", "),
      })),
    schemes: enrolments.map((e: Enrolment) => {
      const pb = passbook(e, entries, today);
      return {
        id: e.id,
        number: e.number,
        plan: e.planName,
        paid: `${pb.paidCount} of ${e.tenureMonths}`,
        phase: pb.phase,
        paidTotal: pb.paidTotal,
      };
    }),
    lifetime: orders
      .filter((o) => SETTLED.has(o.status))
      .reduce((s, o) => s + o.totals.total, 0) as Paise,
  });
}

// ── dashboard and reports ───────────────────────────────────────────────────

export interface Alert {
  tone: "warn" | "info";
  text: string;
  href: string;
}

export interface Dashboard {
  today: { revenue: Paise; orders: number; collections: Paise; instalments: number };
  month: { revenue: Paise; orders: number; aov: Paise; collections: Paise };
  pending: {
    dispatch: number;
    returns: number;
    dueThisWeek: number;
    missed: number;
    failedPayments: number;
  };
  activeCustomers: number;
  inventory: { skus: number; units: number; low: number; out: number; metalValue: Paise };
  board: {
    at: string;
    source: string;
    gold22: PaisePerGram;
    gold24: PaisePerGram;
    publishedToday: boolean;
    scheduled: number;
  };
  liability: Paise;
  topDesigns: { name: string; slug: string; units: number; revenue: Paise }[];
  recentOrders: {
    id: string;
    number: string;
    at: string;
    customer: string;
    total: Paise;
    status: Order["status"];
  }[];
  alerts: Alert[];
}

export async function dashboard(ctx: Ctx): Promise<Dashboard> {
  requirePerm(ctx, "orders.view");
  const nowD = ctx.clock.now();
  const now = nowD.getTime();
  const today = istDate(nowD);
  const [orders, schemes, stock, boards, entries, log] = await Promise.all([
    ctx.repos.orders.list(),
    schemesOverview(ctx),
    inventory(ctx),
    rateBoards(ctx),
    ctx.repos.schemes.entries(),
    ctx.repos.audit.list(200),
  ]);
  const settled = orders.filter((o) => SETTLED.has(o.status));
  const isToday = (iso: string) => istDate(new Date(iso)) === today;
  const in30 = (iso: string) => now - Date.parse(iso) <= 30 * DAY;
  const sum = (xs: { totals: { total: Paise } }[]) =>
    xs.reduce((s, o) => s + o.totals.total, 0) as Paise;
  const inst = entries.filter((e) => e.kind === "instalment") as Extract<
    (typeof entries)[number],
    { kind: "instalment" }
  >[];
  const month = settled.filter((o) => in30(o.createdAt));
  const designs = new Map<string, { name: string; slug: string; units: number; revenue: Paise }>();
  for (const o of month)
    for (const l of o.lines) {
      const d = designs.get(l.productId) ?? {
        name: l.name,
        slug: l.slug,
        units: 0,
        revenue: 0 as Paise,
      };
      designs.set(l.productId, {
        ...d,
        units: d.units + l.qty,
        revenue: (d.revenue + l.breakup.total) as Paise,
      });
    }
  const active = new Set<string>([
    ...month.flatMap((o) => (o.userId ? [o.userId] : [])),
    ...schemes.members.filter((m) => m.phase === "paying").map((m) => m.enrolmentId),
  ]);
  const live = stock.filter((s) => s.active && !s.madeToOrder);
  const low = live.filter((s) => s.stock === 1);
  const out = live.filter((s) => s.stock === 0);
  const publishedToday = boards.boards.some(
    (b) => b.status !== "scheduled" && istDate(new Date(b.at)) === today,
  );
  const dispatch = orders.filter((o) => o.status === "paid" || o.status === "packed").length;
  const returns = orders.filter((o) => o.status === "return_requested").length;
  const failedPayments =
    log.filter((l) => l.action === "scheme.payment.failed" && in30(l.at)).length +
    orders.filter((o) => o.status === "payment_failed" && in30(o.createdAt)).length;

  const alerts: Alert[] = [];
  if (!publishedToday)
    alerts.push({
      tone: "warn",
      text: "Today's rate board isn't published. The store is pricing from the simulated market feed.",
      href: "/admin/rates",
    });
  if (returns)
    alerts.push({
      tone: "warn",
      text: `${returns} return ${returns === 1 ? "request is" : "requests are"} waiting for inspection.`,
      href: "/admin/orders?s=return_requested",
    });
  if (dispatch)
    alerts.push({
      tone: "info",
      text: `${dispatch} paid ${dispatch === 1 ? "order needs" : "orders need"} packing or dispatch.`,
      href: "/admin/orders?s=open",
    });
  if (out.length)
    alerts.push({
      tone: "warn",
      text: `${out.length} ready-to-ship ${out.length === 1 ? "SKU is" : "SKUs are"} out of stock and hidden from "Ready to ship".`,
      href: "/admin/inventory?f=out",
    });
  if (low.length)
    alerts.push({
      tone: "info",
      text: `${low.length} SKUs are down to their last piece.`,
      href: "/admin/inventory?f=low",
    });
  if (schemes.missed)
    alerts.push({
      tone: "warn",
      text: `${schemes.missed} scheme ${schemes.missed === 1 ? "instalment is" : "instalments are"} overdue past grace.`,
      href: "/admin/schemes?f=missed",
    });
  if (schemes.redeemable)
    alerts.push({
      tone: "info",
      text: `${schemes.redeemable} ${schemes.redeemable === 1 ? "member can" : "members can"} redeem now.`,
      href: "/admin/schemes?f=redeemable",
    });

  return {
    today: {
      revenue: sum(settled.filter((o) => isToday(o.createdAt))),
      orders: settled.filter((o) => isToday(o.createdAt)).length,
      collections: inst.filter((e) => isToday(e.at)).reduce((s, e) => s + e.amount, 0) as Paise,
      instalments: inst.filter((e) => isToday(e.at)).length,
    },
    month: {
      revenue: sum(month),
      orders: month.length,
      aov: (month.length ? Math.round(sum(month) / month.length) : 0) as Paise,
      collections: inst.filter((e) => in30(e.at)).reduce((s, e) => s + e.amount, 0) as Paise,
    },
    pending: {
      dispatch,
      returns,
      dueThisWeek: schemes.dueThisWeek,
      missed: schemes.missed,
      failedPayments,
    },
    activeCustomers: active.size,
    inventory: {
      skus: live.length,
      units: live.reduce((s, x) => s + x.stock, 0),
      low: low.length,
      out: out.length,
      metalValue: stock.reduce((s, x) => s + x.metalValue, 0) as Paise,
    },
    board: {
      at: boards.live.at,
      source: boards.live.source,
      gold22: boards.live.board["22K"],
      gold24: boards.live.board["24K"],
      publishedToday,
      scheduled: boards.boards.filter((b) => b.status === "scheduled").length,
    },
    liability: schemes.liability.total,
    topDesigns: [...designs.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
    recentOrders: [...orders]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6)
      .map((o) => ({
        id: o.id,
        number: o.number,
        at: o.createdAt,
        customer: o.contact.name,
        total: o.totals.total,
        status: o.status,
      })),
    alerts,
  };
}

export interface Reports {
  days: { date: string; revenue: Paise; orders: number; collections: Paise }[];
  byCategory: { name: string; revenue: Paise; units: number }[];
  byPurity: { purity: Purity; revenue: Paise; mg: Milligrams }[];
  components: {
    metal: Paise;
    making: Paise;
    stones: Paise;
    other: Paise;
    tax: Paise;
    savings: Paise;
  };
  totals: { revenue: Paise; orders: number; collections: Paise; refunds: Paise };
}

export async function reports(ctx: Ctx, input: { days: number }): Promise<Reports> {
  requirePerm(ctx, "reports.view");
  const nowD = ctx.clock.now();
  const today = istDate(nowD);
  const from = addDays(today, -(input.days - 1));
  const [orders, entries, products, cats] = await Promise.all([
    ctx.repos.orders.list(),
    ctx.repos.schemes.entries(),
    ctx.repos.catalog.products(),
    ctx.repos.catalog.categories(),
  ]);
  const inRange = (iso: string) => istDate(new Date(iso)) >= from;
  const settled = orders.filter((o) => SETTLED.has(o.status) && inRange(o.createdAt));
  const inst = entries.filter(
    (e): e is Extract<typeof e, { kind: "instalment" }> => e.kind === "instalment" && inRange(e.at),
  );
  const days: Reports["days"] = [];
  for (let d = from; d <= today; d = addDays(d, 1)) {
    const os = settled.filter((o) => istDate(new Date(o.createdAt)) === d);
    days.push({
      date: d,
      revenue: os.reduce((s, o) => s + o.totals.total, 0) as Paise,
      orders: os.length,
      collections: inst
        .filter((e) => istDate(new Date(e.at)) === d)
        .reduce((s, e) => s + e.amount, 0) as Paise,
    });
  }
  const catOf = new Map(
    products.map((p) => [p.id, cats.find((c) => c.id === p.categoryId)?.title ?? "Other"]),
  );
  const byCat = new Map<string, { name: string; revenue: Paise; units: number }>();
  const byPur = new Map<Purity, { purity: Purity; revenue: Paise; mg: Milligrams }>();
  const comp = { metal: 0, making: 0, stones: 0, other: 0, tax: 0, savings: 0 };
  for (const o of settled)
    for (const l of o.lines) {
      const n = catOf.get(l.productId) ?? "Other";
      const c = byCat.get(n) ?? { name: n, revenue: 0 as Paise, units: 0 };
      byCat.set(n, {
        name: n,
        revenue: (c.revenue + l.breakup.total) as Paise,
        units: c.units + l.qty,
      });
      const p = byPur.get(l.purity) ?? {
        purity: l.purity,
        revenue: 0 as Paise,
        mg: 0 as Milligrams,
      };
      byPur.set(l.purity, {
        purity: l.purity,
        revenue: (p.revenue + l.breakup.total) as Paise,
        mg: (p.mg + l.breakup.netWeight) as Milligrams,
      });
      comp.metal += l.breakup.taxable.metal;
      comp.making += l.breakup.taxable.making;
      comp.stones += l.breakup.taxable.stones;
      comp.other += l.breakup.taxable.other;
      comp.tax += l.breakup.taxTotal;
      comp.savings += l.breakup.savings;
    }
  return {
    days,
    byCategory: [...byCat.values()].sort((a, b) => b.revenue - a.revenue),
    byPurity: [...byPur.values()].sort((a, b) => b.revenue - a.revenue),
    components: comp as Reports["components"],
    totals: {
      revenue: settled.reduce((s, o) => s + o.totals.total, 0) as Paise,
      orders: settled.length,
      collections: inst.reduce((s, e) => s + e.amount, 0) as Paise,
      refunds: orders
        .filter((o) => o.refund && inRange(o.refund.at))
        .reduce((s, o) => s + (o.refund?.amount ?? 0), 0) as Paise,
    },
  };
}

// ── the buyer's own payment history ─────────────────────────────────────────

export interface MyPayment {
  id: string;
  at: string;
  label: string;
  href: string;
  method: string;
  amount: Paise;
  status: "succeeded" | "pending" | "failed" | "refunded";
}

export async function myPayments(ctx: Ctx): Promise<MyPayment[]> {
  if (!ctx.actor) return [];
  const [orders, enrolments] = await Promise.all([
    ctx.repos.orders.byUser(ctx.actor.userId),
    ctx.repos.schemes.enrolments({ userId: ctx.actor.userId }),
  ]);
  const entries = await ctx.repos.schemes.entries(enrolments.map((e) => e.id));
  const out: MyPayment[] = [];
  const M: Record<string, string> = {
    upi: "UPI",
    card: "Card",
    netbanking: "Net banking",
    scheme: "Scheme balance",
  };
  for (const o of orders) {
    for (const p of o.payments)
      out.push({
        id: p.id,
        at: p.at,
        label: `Order ${o.number}`,
        href: `/orders/${o.id}`,
        method: M[p.method] ?? p.method,
        amount: p.amount,
        status: p.status,
      });
    if (o.refund)
      out.push({
        id: o.refund.ref,
        at: o.refund.at,
        label: `Refund · ${o.number}`,
        href: `/orders/${o.id}`,
        method: o.refund.to === "credit-note" ? "Credit note" : "To original method",
        amount: o.refund.amount,
        status: "refunded",
      });
  }
  const en = new Map(enrolments.map((e) => [e.id, e]));
  for (const x of entries)
    if (x.kind === "instalment") {
      const e = en.get(x.enrolmentId);
      out.push({
        id: x.id,
        at: x.at,
        label: `${e?.planName ?? "Scheme"} · month ${x.month}`,
        href: `/schemes/my/${x.enrolmentId}/receipt/${encodeURIComponent(x.id)}`,
        method: x.ref.startsWith("upi") ? "UPI" : x.ref.startsWith("nb") ? "Net banking" : "Card",
        amount: x.amount,
        status: "succeeded",
      });
    }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}
