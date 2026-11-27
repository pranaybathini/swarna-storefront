import "server-only";
import type { Ctx } from "@/core/ports";
import { simulatedMarket } from "@/adapters/market/simulated";
import { createMemoryRepos } from "@/adapters/memory";
import { seedRepos } from "@/adapters/seed";
import { DATA_MODE } from "@/lib/env";

const systemClock = { now: () => new Date() };
const g = globalThis as unknown as { __swarnaCtx?: Promise<Ctx> };

/**
 * Server-side context.
 *  - mysql mode:   MySQL repositories — the source of truth.
 *  - browser mode: a read-only in-memory copy of the seed, used only to server-render the first
 *                  paint (SEO). The visitor's IndexedDB then takes over on the client.
 */
export function getServerCtx(): Promise<Ctx> {
  return (g.__swarnaCtx ??= (async () => {
    if (DATA_MODE === "mysql") {
      const [{ getDb }, { createMysqlRepos }] = await Promise.all([import("@/adapters/mysql/client"), import("@/adapters/mysql")]);
      return { repos: createMysqlRepos(getDb()), market: simulatedMarket, clock: systemClock };
    }
    const repos = createMemoryRepos();
    await seedRepos(repos);
    return { repos, market: simulatedMarket, clock: systemClock };
  })());
}
