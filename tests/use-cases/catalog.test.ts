import { beforeAll, describe, expect, it } from "vitest";
import { invoke } from "@/core/api/procedures";
import { createMemoryRepos } from "@/adapters/memory";
import { seedRepos } from "@/adapters/seed";
import { simulatedMarket } from "@/adapters/market/simulated";
import type { Ctx } from "@/core/ports";

const at = new Date("2026-11-27T05:00:00Z");
let ctx: Ctx;
beforeAll(async () => {
  const repos = createMemoryRepos();
  await seedRepos(repos);
  ctx = { repos, market: simulatedMarket, clock: { now: () => at } };
});

describe("catalog.list", () => {
  it("filters by category and sorts by live price", async () => {
    const r = await invoke(ctx, "catalog.list", { category: "rings", sort: "price-asc" });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    expect(r.value.total).toBe(6);
    const prices = r.value.items.map((i) => i.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });
  it("searches with typos and prefixes", async () => {
    const r = await invoke(ctx, "catalog.list", { q: "jhumka" });
    expect(r.ok && r.value.items.map((i) => i.slug)).toContain("utsav-temple-jhumkas");
    const fuzzy = await invoke(ctx, "catalog.list", { q: "mangalsutr" });
    expect(fuzzy.ok && fuzzy.value.total).toBeGreaterThan(0);
  });
  it("applies price bands in rupees", async () => {
    const r = await invoke(ctx, "catalog.list", { maxPrice: 25_000 });
    expect(r.ok && r.value.items.every((i) => i.price <= 25_000 * 100)).toBe(true);
  });
  it("counts facets within scope, before attribute filters", async () => {
    const r = await invoke(ctx, "catalog.list", { category: "rings", metal: ["platinum"] });
    if (!r.ok) throw new Error();
    expect(r.value.total).toBe(1);
    expect(r.value.facets.metal.map((f) => f.value).sort()).toEqual(["gold", "platinum"]);
  });
  it("rejects invalid input at the edge", async () => {
    const r = await invoke(ctx, "catalog.list", { pageSize: 1000 });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error.code).toBe("VALIDATION");
  });
});

describe("pricing.quote", () => {
  it("quotes a variant with an expiry from settings", async () => {
    const r = await invoke(ctx, "pricing.quote", { productId: "taara-solitaire-ring", variantId: "taara-solitaire-ring-1" });
    if (!r.ok) throw new Error();
    expect(Date.parse(r.value.expiresAt) - Date.parse(r.value.createdAt)).toBe(15 * 60_000);
    expect(r.value.breakup.total % 100).toBe(0);
  });
  it("uses IGST for an inter-state delivery", async () => {
    const r = await invoke(ctx, "pricing.quote", { productId: "om-pendant", variantId: "om-pendant-1", shipState: "29" });
    expect(r.ok && r.value.breakup.taxes.map((t) => t.kind)).toEqual(["IGST"]);
  });
  it("returns NOT_FOUND for unknown variants", async () => {
    const r = await invoke(ctx, "pricing.quote", { productId: "om-pendant", variantId: "nope" });
    expect(!r.ok && r.error.code).toBe("NOT_FOUND");
  });
});

describe("rates", () => {
  it("prefers today's published board over the feed", async () => {
    const feed = simulatedMarket.snapshot(at);
    await ctx.repos.rates.publish({ ...feed, id: "board-today", source: "board", at: "2026-11-27T03:30:00.000Z" });
    const r = await invoke(ctx, "rates.current", {});
    expect(r.ok && r.value.current.id).toBe("board-today");
  });
  it("ends every history range exactly at the current rate", async () => {
    const cur = await invoke(ctx, "rates.current", {});
    for (const range of ["1D", "1W", "1M", "1Y", "5Y"] as const) {
      const h = await invoke(ctx, "rates.history", { purity: "22K", range });
      expect(h.ok && cur.ok && h.value.at(-1)!.value).toBe(cur.ok && cur.value.current.board["22K"]);
    }
  });
});
