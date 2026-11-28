/**
 * Browser-mode transport: runs the core use-cases in the visitor's browser against IndexedDB.
 * Loaded lazily, and only in browser builds. The session token lives in localStorage; it is
 * a demo running on the visitor's own device, so there is no server to hold a cookie.
 */
import { invoke } from "@/core/api/procedures";
import { contextFor, type Runtime } from "@/core/api/context";
import { createBrowserRepos, SwarnaDB } from "@/adapters/browser";
import { seedRepos } from "@/adapters/seed";
import { seedDemo } from "@/adapters/seed-demo";
import { simulatedMarket } from "@/adapters/market/simulated";
import { demoNotifier } from "@/adapters/notify/demo";
import { createMockGateway } from "@/adapters/payments/mock";
import type { Call } from "./transport";

/** Bump when the seed changes so returning visitors get the new data. */
export const SEED_VERSION = 2;
const TOKEN_KEY = "swarna.session.v1";

export async function openDemoDb(): Promise<SwarnaDB> {
  const db = new SwarnaDB();
  const marker = await db.kv.get("seedVersion");
  if (marker?.value !== SEED_VERSION) {
    const repos = createBrowserRepos(db);
    await seedRepos(repos);
    await seedDemo(repos, simulatedMarket, new Date());
    await db.kv.put({ key: "seedVersion", value: SEED_VERSION });
  }
  return db;
}

export async function resetDemo(): Promise<void> {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {}
  await new SwarnaDB().delete();
}

const read = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export async function createLocalCall(): Promise<Call> {
  const db = await openDemoDb();
  const rt: Runtime = { repos: createBrowserRepos(db), market: simulatedMarket, notifier: demoNotifier, payments: createMockGateway(), demo: true };
  const sink = {
    issue: (token: string) => {
      try {
        localStorage.setItem(TOKEN_KEY, token);
      } catch {}
    },
    clear: () => {
      try {
        localStorage.removeItem(TOKEN_KEY);
      } catch {}
    },
  };
  return async (name, input) => invoke(await contextFor(rt, read(), sink), name, input);
}
