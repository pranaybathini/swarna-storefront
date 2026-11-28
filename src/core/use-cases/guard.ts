import { can, type Actor, type Permission } from "../domain/identity";
import { DomainException } from "../domain/result";
import type { Ctx } from "../ports";

/** Authorisation lives in use cases, never only in the UI (ADR-0006). */
export function requireUser(ctx: Ctx): Actor {
  if (!ctx.actor) throw new DomainException({ code: "UNAUTHENTICATED" });
  return ctx.actor;
}
export function requireStaff(ctx: Ctx): Actor {
  const a = requireUser(ctx);
  if (a.role === "customer") throw new DomainException({ code: "FORBIDDEN", reason: "Staff only." });
  return a;
}
export function requireOwner(ctx: Ctx): Actor {
  const a = requireUser(ctx);
  if (a.role !== "owner") throw new DomainException({ code: "FORBIDDEN", reason: "Only the owner can do this." });
  return a;
}
export function requirePerm(ctx: Ctx, p: Permission): Actor {
  const a = requireStaff(ctx);
  if (!can(a.role, p)) throw new DomainException({ code: "FORBIDDEN", reason: `Your role can't do this (${p}).` });
  return a;
}
