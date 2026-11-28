/**
 * Sign-in by mobile + OTP, sessions, and the demo personas (ADR-0006).
 * Tokens and codes are only ever stored hashed. OTPs expire, rate-limit resends, and lock after
 * too many attempts; responses never reveal whether a number already has an account.
 */
import {
  OTP,
  PHONE_RE,
  SESSION_TTL_MS,
  type Actor,
  type Role,
  type User,
} from "../domain/identity";
import { err, ok, type Result } from "../domain/result";
import { newId, randomDigits, randomToken, safeEqual, sha256Hex } from "../lib/crypto";
import type { Ctx } from "../ports";

/** What the UI may see about a user (the owner's own record). */
export type PublicUser = User;

export async function requestOtp(
  ctx: Ctx,
  input: { phone: string },
): Promise<Result<{ resendAfterSec: number; devCode?: string }>> {
  if (!PHONE_RE.test(input.phone))
    return err({ code: "VALIDATION", issues: ["phone: enter a 10-digit Indian mobile number"] });
  const now = ctx.clock.now();
  const prev = await ctx.repos.otps.get(input.phone);
  if (prev && now.getTime() - Date.parse(prev.sentAt) < OTP.resendAfterMs) {
    return err({
      code: "CONFLICT",
      reason: "A code was just sent. Wait a few seconds before asking for another.",
    });
  }
  const code = randomDigits(OTP.length);
  await ctx.repos.otps.put({
    phone: input.phone,
    codeHash: await sha256Hex(`${input.phone}:${code}`),
    sentAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + OTP.ttlMs).toISOString(),
    attempts: 0,
  });
  const sent = await ctx.notifier.sendOtp(input.phone, code);
  return ok({
    resendAfterSec: OTP.resendAfterMs / 1000,
    ...(sent.devCode ? { devCode: sent.devCode } : {}),
  });
}

export interface SignedIn {
  user: PublicUser;
  isNew: boolean;
}

export async function verifyOtp(
  ctx: Ctx,
  input: { phone: string; code: string },
): Promise<Result<SignedIn>> {
  const now = ctx.clock.now();
  const c = await ctx.repos.otps.get(input.phone);
  const wrong = err({
    code: "VALIDATION" as const,
    issues: ["code: that code isn't right, or it has expired. Ask for a new one."],
  });
  if (!c || Date.parse(c.expiresAt) < now.getTime()) return wrong;
  if (c.attempts >= OTP.maxAttempts) {
    await ctx.repos.otps.remove(input.phone);
    return err({ code: "CONFLICT", reason: "Too many attempts. Ask for a new code." });
  }
  if (!safeEqual(c.codeHash, await sha256Hex(`${input.phone}:${input.code}`))) {
    await ctx.repos.otps.put({ ...c, attempts: c.attempts + 1 });
    return wrong;
  }
  await ctx.repos.otps.remove(input.phone);

  let user = await ctx.repos.users.byPhone(input.phone);
  const isNew = !user;
  if (!user) {
    user = {
      id: newId("u", now),
      phone: input.phone,
      role: "customer",
      createdAt: now.toISOString(),
      addresses: [],
      consents: { marketing: false, reminders: true },
    };
    await ctx.repos.users.save(user);
  }
  await startSession(ctx, user.id);
  return ok({ user, isNew });
}

/** Opens a session and hands the token to the transport's sink (never to the caller). */
async function startSession(ctx: Ctx, userId: string): Promise<void> {
  const now = new Date(); // real time: a session's life doesn't follow the demo clock
  const token = randomToken();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  await ctx.repos.sessions.create({
    tokenHash: await sha256Hex(token),
    userId,
    createdAt: now.toISOString(),
    expiresAt,
  });
  ctx.session?.issue(token, expiresAt);
}

export async function signOut(ctx: Ctx): Promise<Result<{ signedOut: true }>> {
  if (ctx.sessionHash) await ctx.repos.sessions.revoke(ctx.sessionHash);
  ctx.session?.clear();
  return ok({ signedOut: true });
}

/** Resolve a raw session token to the caller. Expired sessions are removed on sight. */
export async function resolveActor(
  ctx: Pick<Ctx, "repos">,
  token: string | undefined | null,
): Promise<{ actor: Actor | null; sessionHash?: string }> {
  if (!token) return { actor: null };
  const h = await sha256Hex(token);
  const s = await ctx.repos.sessions.get(h);
  if (!s) return { actor: null };
  if (Date.parse(s.expiresAt) < Date.now()) {
    await ctx.repos.sessions.revoke(h);
    return { actor: null };
  }
  const u = await ctx.repos.users.byId(s.userId);
  return u ? { actor: { userId: u.id, role: u.role }, sessionHash: h } : { actor: null };
}

export async function me(ctx: Ctx): Promise<PublicUser | null> {
  return ctx.actor ? ctx.repos.users.byId(ctx.actor.userId) : null;
}

// ── demo personas ───────────────────────────────────────────────────────────

export const PERSONAS = {
  shopper: { phone: "9876500001", role: "customer" as Role, label: "Ananya, shopper" },
  member: { phone: "9876500002", role: "customer" as Role, label: "Pranay, scheme member" },
  staff: { phone: "9000000002", role: "staff" as Role, label: "Priya, sales staff" },
  manager: { phone: "9000000003", role: "manager" as Role, label: "Arjun, store manager" },
  owner: { phone: "9000000001", role: "owner" as Role, label: "Meenakshi, admin" },
} as const;
export type Persona = keyof typeof PERSONAS;

/** One-click sign-in as a seeded persona. Only when the deployment is a demo. */
export async function demoSignIn(ctx: Ctx, input: { persona: Persona }): Promise<Result<SignedIn>> {
  if (!ctx.demo)
    return err({ code: "FORBIDDEN", reason: "Personas are only available in the demo." });
  const user = await ctx.repos.users.byPhone(PERSONAS[input.persona].phone);
  if (!user) return err({ code: "NOT_FOUND", entity: "persona", id: input.persona });
  if (ctx.sessionHash) await ctx.repos.sessions.revoke(ctx.sessionHash);
  await startSession(ctx, user.id);
  return ok({ user, isNew: false });
}
