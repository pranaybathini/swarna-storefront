/** Staff and owner operations that aren't scheme- or order-specific (PRD I). */
import {
  displayName,
  maskEmail,
  maskPan,
  maskPhone,
  type Role,
  type User,
} from "../domain/identity";
import { deriveBoard } from "../domain/metal";
import { istDate, type RateSnapshot } from "../domain/rates";
import { err, ok, type Result } from "../domain/result";
import type { StoreSettings } from "../domain/settings";
import { rupees, type Paise, type PaisePerGram } from "../domain/units";
import { newId } from "../lib/crypto";
import type { AuditEntry, Ctx } from "../ports";
import { requirePerm } from "./guard";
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
  requirePerm(ctx, "customers.view");
  const [users, orders, enrolments] = await Promise.all([
    ctx.repos.users.list(),
    ctx.repos.orders.list(),
    ctx.repos.schemes.enrolments(),
  ]);
  return users.map((u: User) => {
    const mine = orders.filter(
      (o) =>
        o.userId === u.id &&
        o.status !== "cancelled" &&
        o.status !== "pending_payment" &&
        o.status !== "payment_failed",
    );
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

export async function revealPii(
  ctx: Ctx,
  input: { userId: string; field: "phone" | "pan" | "email" },
): Promise<Result<{ value: string }>> {
  const a = requirePerm(ctx, "pii.reveal");
  const u = await ctx.repos.users.byId(input.userId);
  if (!u) return err({ code: "NOT_FOUND", entity: "user", id: input.userId });
  const value =
    input.field === "phone"
      ? u.phone
      : input.field === "pan"
        ? (u.kyc?.pan ?? "")
        : (u.kyc?.email ?? u.email ?? "");
  await audit(ctx, a.userId, "pii.reveal", u.id, input.field);
  return ok({ value });
}

export async function auditLog(ctx: Ctx): Promise<AuditEntry[]> {
  requirePerm(ctx, "audit.view");
  return ctx.repos.audit.list(200);
}

/**
 * Publish a board from 24K / 999 / 950 reference rates; other purities derive by fineness.
 * With `effectiveAt` the board is scheduled: it is stored now and takes effect at that instant.
 */
export async function publishBoard(
  ctx: Ctx,
  input: { gold: number; silver: number; platinum: number; effectiveAt?: string | undefined },
): Promise<Result<RateSnapshot>> {
  const a = requirePerm(ctx, "rates.publish");
  const clock = ctx.clock.now();
  const eff = input.effectiveAt ? new Date(input.effectiveAt) : clock;
  if (Number.isNaN(eff.getTime()) || eff.getTime() < clock.getTime() - 60_000)
    return err({ code: "VALIDATION", issues: ["effectiveAt: choose now or a time in the future"] });
  if (eff.getTime() > clock.getTime() + 7 * 86_400_000)
    return err({
      code: "VALIDATION",
      issues: ["effectiveAt: a board can be scheduled at most 7 days ahead"],
    });
  const now = eff;
  const ref = {
    gold: rupees(input.gold),
    silver: rupees(input.silver),
    platinum: rupees(input.platinum),
  } as unknown as Record<"gold" | "silver" | "platinum", PaisePerGram>;
  const { feed } = await currentRates(ctx);
  // Guard against a slipped digit: a board more than 10% from the market needs a second look.
  for (const metal of ["gold", "silver", "platinum"] as const) {
    const market = feed.board[metal === "gold" ? "24K" : metal === "silver" ? "S999" : "PT950"];
    if (Math.abs(ref[metal] - market) / market > 0.1)
      return err({
        code: "VALIDATION",
        issues: [
          `${metal}: more than 10% away from the market (${(market / 100).toFixed(0)}/g). Check the figure.`,
        ],
      });
  }
  const snap: RateSnapshot = {
    id: `board-${istDate(now)}-${now.getTime().toString(36)}`,
    at: now.toISOString(),
    source: "board",
    board: deriveBoard(ref),
  };
  await ctx.repos.rates.publish(snap);
  const scheduled = eff.getTime() > clock.getTime() + 60_000;
  await audit(
    ctx,
    a.userId,
    scheduled ? "rates.schedule" : "rates.publish",
    snap.id,
    `24K ₹${input.gold}/g · 22K ₹${Math.round(snap.board["22K"] / 100)}/g${scheduled ? ` · from ${eff.toISOString()}` : ""}`,
  );
  return ok(snap);
}

export async function saveSettings(
  ctx: Ctx,
  input: Partial<Pick<StoreSettings, "quoteTtlMinutes" | "returnWindowDays">> & {
    gstPolicy?: "composite" | "itemised" | undefined;
  },
): Promise<StoreSettings> {
  const a = requirePerm(ctx, "settings.edit");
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
export async function timeTravel(
  ctx: Ctx,
  input: { days: number },
): Promise<Result<{ clockOffsetDays: number; today: string }>> {
  if (!ctx.demo) return err({ code: "FORBIDDEN", reason: "Time travel is a demo control." });
  const s = await getSettings(ctx);
  const clockOffsetDays = input.days === 0 ? 0 : (s.clockOffsetDays ?? 0) + input.days;
  await ctx.repos.settings.save({ ...s, clockOffsetDays });
  return ok({
    clockOffsetDays,
    today: istDate(new Date(Date.now() + clockOffsetDays * 86_400_000)),
  });
}

export async function audit(
  ctx: Ctx,
  actorId: string,
  action: string,
  subject: string,
  detail?: string,
) {
  const now = ctx.clock.now();
  await ctx.repos.audit.append({
    id: newId("a", now),
    at: now.toISOString(),
    actorId,
    action,
    subject,
    ...(detail ? { detail } : {}),
  });
}
