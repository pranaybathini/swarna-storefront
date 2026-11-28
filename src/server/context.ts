import "server-only";
import type { Runtime } from "@/core/api/context";
import { simulatedMarket } from "@/adapters/market/simulated";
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
    const base = { market: simulatedMarket, notifier: demoNotifier, payments: createMockGateway(), demo: DEMO };
    if (DATA_MODE === "mysql") {
      const [{ getDb }, { createMysqlRepos }] = await Promise.all([import("@/adapters/mysql/client"), import("@/adapters/mysql")]);
      return { ...base, repos: createMysqlRepos(getDb()) };
    }
    const repos = createMemoryRepos();
    await seedRepos(repos);
    await seedDemo(repos, simulatedMarket, new Date());
    return { ...base, repos };
  })());
}
