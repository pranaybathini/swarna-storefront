/**
 * Browser-mode transport: runs the core use-cases in the visitor's browser against IndexedDB.
 * Loaded lazily, and only in browser builds.
 */
import { invoke } from "@/core/api/procedures";
import type { Ctx } from "@/core/ports";
import { createBrowserRepos, SwarnaDB } from "@/adapters/browser";
import { seedRepos } from "@/adapters/seed";
import { simulatedMarket } from "@/adapters/market/simulated";
import type { Call } from "./transport";

/** Bump when the seed catalogue changes so returning visitors get the new data. */
export const SEED_VERSION = 1;

export async function openDemoDb(): Promise<SwarnaDB> {
  const db = new SwarnaDB();
  const marker = await db.kv.get("seedVersion");
  if (marker?.value !== SEED_VERSION) {
    await seedRepos(createBrowserRepos(db));
    await db.kv.put({ key: "seedVersion", value: SEED_VERSION });
  }
  return db;
}

export async function resetDemo(): Promise<void> {
  await new SwarnaDB().delete();
}

export async function createLocalCall(): Promise<Call> {
  const db = await openDemoDb();
  const ctx: Ctx = { repos: createBrowserRepos(db), market: simulatedMarket, clock: { now: () => new Date() } };
  return (name, input) => invoke(ctx, name, input);
}
