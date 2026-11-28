import { contextFor, type Runtime } from "@/core/api/context";
import { invoke, type ProcInput, type ProcName } from "@/core/api/procedures";
import type { Ctx } from "@/core/ports";
import { createMemoryRepos } from "@/adapters/memory";
import { simulatedMarket } from "@/adapters/market/simulated";
import { createMockGateway } from "@/adapters/payments/mock";
import { seedRepos } from "@/adapters/seed";
import { seedDemo } from "@/adapters/seed-demo";

/** A seeded demo runtime plus a tiny client that keeps a session like a browser would. */
export async function makeRuntime(now = new Date("2026-11-27T05:30:00Z")) {
  const repos = createMemoryRepos();
  await seedRepos(repos);
  await seedDemo(repos, simulatedMarket, now);
  const codes: string[] = [];
  const rt: Runtime = {
    repos,
    market: simulatedMarket,
    notifier: { sendOtp: async (_p, code) => (codes.push(code), { devCode: code }) },
    payments: createMockGateway(),
    demo: true,
  };
  return { rt, codes, now };
}

export function client(rt: Runtime, now: Date) {
  let token: string | null = null;
  const sink = { issue: (t: string) => void (token = t), clear: () => void (token = null) };
  const ctx = async (): Promise<Ctx> => {
    const c = await contextFor(rt, token, sink);
    const offset = c.clock.now().getTime() - Date.now();
    return { ...c, clock: { now: () => new Date(now.getTime() + offset) } };
  };
  return {
    call: async <N extends ProcName>(name: N, input: ProcInput<N>) =>
      invoke(await ctx(), name, input),
    ctx,
    signedIn: () => token !== null,
  };
}
