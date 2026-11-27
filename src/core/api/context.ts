/**
 * Building a per-call context from long-lived parts. Shared by both transports, so the rules
 * for who the caller is and what time it is are identical in the browser and on the server.
 */
import { istDate } from "../domain/rates";
import type { Clock, Ctx, MarketFeed, Notifier, PaymentGateway, Repos, SessionSink } from "../ports";
import { resolveActor } from "../use-cases/auth";

export interface Runtime {
  repos: Repos;
  market: MarketFeed;
  notifier: Notifier;
  payments: PaymentGateway;
  demo: boolean;
}

/** The store's clock: real time, shifted by the demo's time-travel offset when there is one. */
async function storeClock(rt: Runtime): Promise<Clock> {
  if (!rt.demo) return { now: () => new Date() };
  const days = (await rt.repos.settings.get())?.clockOffsetDays ?? 0;
  return { now: () => new Date(Date.now() + days * 86_400_000) };
}

export async function contextFor(rt: Runtime, token: string | null | undefined, session?: SessionSink): Promise<Ctx> {
  const [clock, who] = await Promise.all([storeClock(rt), resolveActor(rt, token)]);
  return {
    repos: rt.repos,
    market: rt.market,
    clock,
    actor: who.actor,
    ...(who.sessionHash ? { sessionHash: who.sessionHash } : {}),
    notifier: rt.notifier,
    payments: rt.payments,
    demo: rt.demo,
    ...(session ? { session } : {}),
  };
}

export const todayIn = (ctx: Pick<Ctx, "clock">) => istDate(ctx.clock.now());
