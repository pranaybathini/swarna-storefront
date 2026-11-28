/** Staff and owner operations that aren't scheme- or order-specific (PRD I). */
import { displayName, maskEmail, maskPan, maskPhone, type Role, type User } from "../domain/identity";
import { deriveBoard } from "../domain/metal";
import { istDate, type RateSnapshot } from "../domain/rates";
import { err, ok, type Result } from "../domain/result";
import type { StoreSettings } from "../domain/settings";
import { rupees, type Paise, type PaisePerGram } from "../domain/units";
import { newId } from "../lib/crypto";
import type { AuditEntry, Ctx } from "../ports";
import { requireOwner, requireStaff } from "./guard";
import { currentRates } from "./rates";
import { getSettings } from "./settings";

export interface CustomerRow {
  id: string;
  name: string;
  phone: string;
  email: string;
  pan: string;
  role: Role;
  kyc: boolean;
  createdAt: string;
  orders: number;
  spent: Paise;
  schemes: number;
}

/** Staff see PII masked; the owner sees it masked too until they reveal a field (audited). */
export async function listCustomers(ctx: Ctx): Promise<CustomerRow[]> {
  requireStaff(ctx);
  const [users, orders, enrolments] = await Promise.all([ctx.repos.users.list(), ctx.repos.orders.list(), ctx.repos.schemes.enrolments()]);
  return users.map((u: User) => {
    const mine = orders.filter((o) => o.userId === u.id && o.status !== "cancelled" && o.status !== "pending_payment" && o.status !== "payment_failed");
    const email = u.kyc?.email ?? u.email;
    return {
      id: u.id,
      name: displayName(u),
      phone: maskPhone(u.phone),
      email: email ? maskEmail(email) : "",
      pan: u.kyc ? maskPan(u.kyc.pan) : "",
      role: u.role,
      kyc: !!u.kyc,
      createdAt: u.createdAt,
      orders: mine.length,
      spent: mine.reduce((s, o) => s + o.totals.total, 0) as Paise,
      schemes: enrolments.filter((e) => e.userId === u.id).length,
    };
  });
}

export async function revealPii(ctx: Ctx, input: { userId: string; field: "phone" | "pan" | "email" }): Promise<Result<{ value: string }>> {
  const a = requireOwner(ctx);
  const u = await ctx.repos.users.byId(input.userId);
  if (!u) return err({ code: "NOT_FOUND", entity: "user", id: input.userId });
  const value = input.field === "phone" ? u.phone : input.field === "pan" ? (u.kyc?.pan ?? "") : (u.kyc?.email ?? u.email ?? "");
  await audit(ctx, a.userId, "pii.reveal", u.id, input.field);
  return ok({ value });
}

export async function auditLog(ctx: Ctx): Promise<AuditEntry[]> {
  requireOwner(ctx);
  return ctx.repos.audit.list(100);
}

/** Publish today's board from 24K / 999 / 950 reference rates; other purities derive by fineness. */
export async function publishBoard(ctx: Ctx, input: { gold: number; silver: number; platinum: number }): Promise<Result<RateSnapshot>> {
  const a = requireStaff(ctx);
  const now = ctx.clock.now();
  const ref = { gold: rupees(input.gold), silver: rupees(input.silver), platinum: rupees(input.platinum) } as unknown as Record<"gold" | "silver" | "platinum", PaisePerGram>;
  const { feed } = await currentRates(ctx);
  // Guard against a slipped digit: a board more than 10% from the market needs a second look.
  for (const metal of ["gold", "silver", "platinum"] as const) {
    const market = feed.board[metal === "gold" ? "24K" : metal === "silver" ? "S999" : "PT950"];
    if (Math.abs(ref[metal] - market) / market > 0.1) return err({ code: "VALIDATION", issues: [`${metal}: more than 10% away from the market (${(market / 100).toFixed(0)}/g). Check the figure.`] });
  }
  const snap: RateSnapshot = { id: `board-${istDate(now)}-${now.getTime().toString(36)}`, at: now.toISOString(), source: "board", board: deriveBoard(ref) };
  await ctx.repos.rates.publish(snap);
  await audit(ctx, a.userId, "rates.publish", snap.id, `24K ₹${input.gold}/g`);
  return ok(snap);
}

export async function saveSettings(ctx: Ctx, input: Partial<Pick<StoreSettings, "quoteTtlMinutes" | "returnWindowDays">> & { gstPolicy?: "composite" | "itemised" | undefined }): Promise<StoreSettings> {
  const a = requireOwner(ctx);
  const s = await getSettings(ctx);
  const next: StoreSettings = {
    ...s,
    ...(input.quoteTtlMinutes ? { quoteTtlMinutes: input.quoteTtlMinutes } : {}),
    ...(input.returnWindowDays ? { returnWindowDays: input.returnWindowDays } : {}),
    ...(input.gstPolicy ? { gst: { ...s.gst, policy: input.gstPolicy } } : {}),
  };
  await ctx.repos.settings.save(next);
  await audit(ctx, a.userId, "settings.save", "store");
  return next;
}

/** Demo only: move the store's clock, so a scheme can be watched maturing. */
export async function timeTravel(ctx: Ctx, input: { days: number }): Promise<Result<{ clockOffsetDays: number; today: string }>> {
  if (!ctx.demo) return err({ code: "FORBIDDEN", reason: "Time travel is a demo control." });
  const s = await getSettings(ctx);
  const clockOffsetDays = input.days === 0 ? 0 : (s.clockOffsetDays ?? 0) + input.days;
  await ctx.repos.settings.save({ ...s, clockOffsetDays });
  return ok({ clockOffsetDays, today: istDate(new Date(Date.now() + clockOffsetDays * 86_400_000)) });
}

export interface Dashboard {
  revenue30: Paise;
  orders30: number;
  aov30: Paise;
  awaiting: number;
  topDesigns: { name: string; slug: string; units: number; revenue: Paise }[];
  board: { at: string; source: string; gold22: PaisePerGram };
}

export async function dashboard(ctx: Ctx): Promise<Dashboard> {
  requireStaff(ctx);
  const now = ctx.clock.now().getTime();
  const orders = (await ctx.repos.orders.list()).filter((o) => ["paid", "packed", "shipped", "delivered"].includes(o.status));
  const recent = orders.filter((o) => now - Date.parse(o.createdAt) <= 30 * 86_400_000);
  const revenue30 = recent.reduce((s, o) => s + o.totals.total, 0) as Paise;
  const designs = new Map<string, { name: string; slug: string; units: number; revenue: Paise }>();
  for (const o of recent)
    for (const l of o.lines) {
      const d = designs.get(l.productId) ?? { name: l.name, slug: l.slug, units: 0, revenue: 0 as Paise };
      designs.set(l.productId, { ...d, units: d.units + l.qty, revenue: (d.revenue + l.breakup.total) as Paise });
    }
  const { current } = await currentRates(ctx);
  return {
    revenue30,
    orders30: recent.length,
    aov30: (recent.length ? Math.round(revenue30 / recent.length) : 0) as Paise,
    awaiting: orders.filter((o) => o.status === "paid" || o.status === "packed").length,
    topDesigns: [...designs.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
    board: { at: current.at, source: current.source, gold22: current.board["22K"] },
  };
}

async function audit(ctx: Ctx, actorId: string, action: string, subject: string, detail?: string) {
  const now = ctx.clock.now();
  await ctx.repos.audit.append({ id: newId("a", now), at: now.toISOString(), actorId, action, subject, ...(detail ? { detail } : {}) });
}
