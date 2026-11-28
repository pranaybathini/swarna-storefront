import "server-only";
import type { Runtime } from "@/core/api/context";
import { liveMarket, refreshLiveRates } from "@/adapters/market/live";
import { createMemoryRepos } from "@/adapters/memory";
import { demoNotifier } from "@/adapters/notify/demo";
import { createMockGateway } from "@/adapters/payments/mock";
import { seedRepos } from "@/adapters/seed";
import { seedDemo } from "@/adapters/seed-demo";
import { DATA_MODE } from "@/lib/env";

const g = globalThis as unknown as { __swarnaRt?: Promise<Runtime> };

/** Demo affordances on the server: on unless the deployment opts out (SWARNA_DEMO=0). */
const DEMO = process.env.SWARNA_DEMO !== "0";

/**
 * Long-lived server runtime.
 *  - mysql mode:   MySQL repositories — the source of truth.
 *  - browser mode: a read-only in-memory copy of the seed, used only to server-render the first
 *                  paint (SEO). The visitor's IndexedDB then takes over on the client.
 */
export function getRuntime(): Promise<Runtime> {
  return (g.__swarnaRt ??= (async () => {
    // Same live daily rates as the browser, so the first paint and the client agree.
    await Promise.race([refreshLiveRates(), new Promise((r) => setTimeout(r, 4000))]);
    setInterval(() => void refreshLiveRates(), 60 * 60_000).unref?.();
    const base = { market: liveMarket, notifier: demoNotifier, payments: createMockGateway(), demo: DEMO };
    if (DATA_MODE === "mysql") {
      const [{ getDb }, { createMysqlRepos }] = await Promise.all([import("@/adapters/mysql/client"), import("@/adapters/mysql")]);
      return { ...base, repos: createMysqlRepos(getDb()) };
    }
    const repos = createMemoryRepos();
    await seedRepos(repos);
    await seedDemo(repos, liveMarket, new Date());
    return { ...base, repos };
  })());
}
