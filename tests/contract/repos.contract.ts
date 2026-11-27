/**
 * Repository contract (ADR-0001). Every adapter must pass this exact suite, which is what
 * makes "same behaviour in MySQL and in the browser" a tested claim rather than a hope.
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { Repos } from "@/core/ports";
import { seedRepos } from "@/adapters/seed";
import { products as seedProducts } from "@seed/catalog";
import { DEFAULT_SETTINGS } from "@/core/domain/settings";
import type { RateSnapshot } from "@/core/domain/rates";
import { simulatedSnapshot } from "@/core/domain/rates";

export function repoContract(name: string, make: () => Promise<Repos>) {
  describe(`repository contract: ${name}`, () => {
    let repos: Repos;
    beforeAll(async () => {
      repos = await make();
      await seedRepos(repos);
    }, 180_000); // container start + image pull on first run

    describe("catalog", () => {
      it("round-trips every seed product exactly", async () => {
        const all = await repos.catalog.products();
        expect(all).toHaveLength(seedProducts.length);
        const byId = new Map(all.map((p) => [p.id, p]));
        for (const p of seedProducts) expect(byId.get(p.id)).toEqual(p);
      });

      it("finds by slug and id, null when missing", async () => {
        expect((await repos.catalog.productBySlug("taara-solitaire-ring"))?.id).toBe("taara-solitaire-ring");
        expect((await repos.catalog.productById("rope-chain-20"))?.variants).toHaveLength(3);
        expect(await repos.catalog.productBySlug("nope")).toBeNull();
        expect(await repos.catalog.productById("nope")).toBeNull();
      });

      it("seeding is idempotent", async () => {
        await seedRepos(repos);
        expect(await repos.catalog.products()).toHaveLength(seedProducts.length);
        expect(await repos.catalog.categories()).toHaveLength(11);
        expect(await repos.catalog.collections()).toHaveLength(4);
      });

      it("saveProduct is an upsert that replaces variants and collections", async () => {
        const p = (await repos.catalog.productById("rekha-stacking-band"))!;
        const updated = {
          ...p,
          name: "Rekha band (edited)",
          collectionIds: ["aangan", "rekha"],
          variants: [{ ...p.variants[0]!, stock: 0 }, p.variants[2]!],
        };
        await repos.catalog.saveProduct(updated);
        const got = (await repos.catalog.productById(p.id))!;
        expect(got).toEqual(updated);
        // restore for other tests
        await repos.catalog.saveProduct(p);
        expect(await repos.catalog.productById(p.id)).toEqual(p);
      });

      it("returns copies, not live references", async () => {
        const a = (await repos.catalog.productById("om-pendant"))!;
        a.name = "mutated";
        expect((await repos.catalog.productById("om-pendant"))!.name).not.toBe("mutated");
      });
    });

    describe("rates", () => {
      it("publishes boards and lists newest first", async () => {
        const s1: RateSnapshot = { ...simulatedSnapshot(new Date("2026-11-26T05:00:00Z")), id: "b1", source: "board" };
        const s2: RateSnapshot = { ...simulatedSnapshot(new Date("2026-11-27T05:00:00Z")), id: "b2", source: "board" };
        await repos.rates.publish(s1);
        await repos.rates.publish(s2);
        const [latest, prev] = await repos.rates.boards(2);
        expect(latest).toEqual(s2);
        expect(prev).toEqual(s1);
        expect(await repos.rates.boards(1)).toHaveLength(1);
      });
      it("re-publishing the same id overwrites", async () => {
        const [b] = await repos.rates.boards(1);
        await repos.rates.publish({ ...b!, board: { ...b!.board, "22K": 1 as never } });
        expect((await repos.rates.boards(1))[0]!.board["22K"]).toBe(1);
      });
    });

    describe("settings", () => {
      it("stores and returns settings", async () => {
        expect(await repos.settings.get()).toEqual(DEFAULT_SETTINGS);
        const s = { ...DEFAULT_SETTINGS, quoteTtlMinutes: 30 };
        await repos.settings.save(s);
        expect(await repos.settings.get()).toEqual(s);
        await repos.settings.save(DEFAULT_SETTINGS);
      });
    });
  });
}
