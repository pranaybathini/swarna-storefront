/** The signed-in customer's own record: profile, KYC, addresses, and DPDP rights. */
import { ageOn, type Address, type Kyc, type User } from "../domain/identity";
import { istDate } from "../domain/rates";
import { err, ok, type Result } from "../domain/result";
import { passbook } from "../domain/scheme";
import type { Ctx } from "../ports";
import { requireUser } from "./guard";

async function own(ctx: Ctx): Promise<User> {
  const a = requireUser(ctx);
  const u = await ctx.repos.users.byId(a.userId);
  if (!u) throw new Error("session user vanished");
  return u;
}

export async function updateProfile(
  ctx: Ctx,
  input: {
    name?: string | undefined;
    email?: string | undefined;
    consents?: User["consents"] | undefined;
  },
): Promise<User> {
  const u = await own(ctx);
  const next: User = {
    ...u,
    ...(input.name ? { name: input.name } : {}),
    ...(input.email ? { email: input.email } : {}),
    ...(input.consents ? { consents: input.consents } : {}),
  };
  await ctx.repos.users.save(next);
  return next;
}

export async function saveKyc(ctx: Ctx, input: Omit<Kyc, "submittedAt">): Promise<Result<User>> {
  const u = await own(ctx);
  const now = ctx.clock.now();
  if (ageOn(input.dob, istDate(now)) < 18)
    return err({ code: "VALIDATION", issues: ["dob: schemes are open to adults (18 or older)"] });
  const kyc: Kyc = { ...stripUndefined(input), submittedAt: now.toISOString() };
  const addresses = u.addresses.some((a) => sameAddress(a, input.address))
    ? u.addresses
    : [input.address, ...u.addresses];
  const next: User = { ...u, kyc, name: u.name ?? input.fullName, email: input.email, addresses };
  await ctx.repos.users.save(next);
  return ok(next);
}

export async function saveAddress(ctx: Ctx, input: Address): Promise<User> {
  const u = await own(ctx);
  const addresses = [
    stripUndefined(input),
    ...u.addresses.filter((a) => !sameAddress(a, input)),
  ].slice(0, 8);
  const next = { ...u, addresses };
  await ctx.repos.users.save(next);
  return next;
}

/** DPDP: everything we hold about the caller, in one portable document. */
export async function exportMyData(ctx: Ctx) {
  const u = await own(ctx);
  const [orders, enrolments] = await Promise.all([
    ctx.repos.orders.byUser(u.id),
    ctx.repos.schemes.enrolments({ userId: u.id }),
  ]);
  const ledger = await ctx.repos.schemes.entries(enrolments.map((e) => e.id));
  return {
    exportedAt: ctx.clock.now().toISOString(),
    user: u,
    orders,
    schemes: enrolments,
    schemeLedger: ledger,
  };
}

/** DPDP erasure, refused (with the reason) while we still owe the customer something. */
export async function deleteMyAccount(ctx: Ctx): Promise<Result<{ deleted: true }>> {
  const u = await own(ctx);
  const today = istDate(ctx.clock.now());
  const enrolments = await ctx.repos.schemes.enrolments({ userId: u.id });
  const entries = await ctx.repos.schemes.entries(enrolments.map((e) => e.id));
  const open = enrolments.filter((e) => {
    const pb = passbook(e, entries, today);
    return (
      pb.phase !== "redeemed" &&
      pb.phase !== "expired" &&
      (pb.cash > 0 || pb.mg > 0 || pb.phase === "paying")
    );
  });
  if (open.length)
    return err({
      code: "CONFLICT",
      reason: `You have ${open.length === 1 ? "a savings scheme" : `${open.length} savings schemes`} with a balance. Redeem or close ${open.length === 1 ? "it" : "them"} first, so nothing you've paid is lost.`,
    });
  const settings = await ctx.repos.settings.get();
  const windowMs = (settings?.returnWindowDays ?? 15) * 86_400_000;
  const orders = await ctx.repos.orders.byUser(u.id);
  if (
    orders.some(
      (o) =>
        ["paid", "packed", "shipped"].includes(o.status) ||
        (o.status === "delivered" &&
          ctx.clock.now().getTime() - Date.parse(o.createdAt) < windowMs),
    )
  ) {
    return err({
      code: "CONFLICT",
      reason:
        "An order is still on its way or inside its return window. You can delete your account once it's settled.",
    });
  }
  await ctx.repos.sessions.revokeAll(u.id);
  await ctx.repos.users.remove(u.id);
  ctx.session?.clear();
  return ok({ deleted: true });
}

const sameAddress = (a: Address, b: Address) =>
  a.line1 === b.line1 && a.pin === b.pin && a.name === b.name;
const stripUndefined = <T extends object>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
