/** Store operations: roles, products, rates with impact and scheduling, returns, payments. */
import { describe, expect, it } from "vitest";
import { quote } from "@/core/domain/pricing";
import { client, makeRuntime } from "../support/ctx";

async function as(persona: "staff" | "manager" | "owner" | "shopper" | "member") {
  const { rt, now } = await makeRuntime();
  const c = client(rt, now);
  await c.call("auth.demo", { persona });
  return { c, rt, now };
}

const draft = {
  slug: "nila-sapphire-ring",
  name: "Nila sapphire ring",
  tagline: "A cushion sapphire on a knife-edge band.",
  story: "Made for every day.",
  categoryId: "rings",
  collectionIds: ["taara"],
  gender: "women" as const,
  occasions: ["daily" as const],
  making: { kind: "percent" as const, rate: 1400 },
  otherCharges: 4500,
  model: { kind: "solitaire", gem: "#2b3f73" },
  active: true,
  variants: [
    {
      sku: "SW-RG-NILA-18Y-12",
      purity: "18K",
      colour: "yellow" as const,
      size: "12",
      grossWeight: 3400,
      netWeight: 3100,
      stones: [{ kind: "sapphire" as const, count: 1, weight: 85, value: 1_800_000 }],
      stock: 2,
      madeToOrder: false,
    },
  ],
};

describe("roles and permissions", () => {
  it("lets sales staff work orders but not publish rates or edit products", async () => {
    const { c } = await as("staff");
    expect((await c.call("admin.orders", {})).ok).toBe(true);
    const pub = await c.call("admin.publishBoard", { gold: 13950, silver: 188, platinum: 5150 });
    expect(!pub.ok && pub.error.code).toBe("FORBIDDEN");
    const save = await c.call("admin.saveProduct", draft);
    expect(!save.ok && save.error.code).toBe("FORBIDDEN");
  });
  it("lets the store manager publish and edit, but not reveal PII or change settings", async () => {
    const { c } = await as("manager");
    expect((await c.call("admin.saveProduct", draft)).ok).toBe(true);
    expect((await c.call("admin.reveal", { userId: "u_ramesh", field: "pan" })).ok).toBe(false);
    expect((await c.call("admin.settings", { quoteTtlMinutes: 20 })).ok).toBe(false);
  });
});

describe("product management", () => {
  it("creates a product whose storefront price is the engine's price, to the paisa", async () => {
    const { c } = await as("manager");
    const saved = await c.call("admin.saveProduct", draft);
    if (!saved.ok) throw new Error(JSON.stringify(saved.error));
    const p = saved.value;
    const [rates, settings, q] = await Promise.all([
      c.call("rates.current", {}),
      c.call("settings.get", {}),
      c.call("pricing.quote", { productId: p.id, variantId: p.variants[0]!.id, qty: 1 }),
    ]);
    if (!rates.ok || !settings.ok || !q.ok) throw new Error("lookup failed");
    // The staff editor previews with the same pure function, client-side:
    const preview = quote({
      product: p,
      variant: p.variants[0]!,
      rates: rates.value.current,
      gst: settings.value.gst,
      supply: { storeState: settings.value.state },
    });
    expect(preview.total).toBe(q.value.breakup.total);
    const listed = await c.call("catalog.list", { q: "nila" });
    expect(listed.ok && listed.value.items[0]?.price).toBe(q.value.breakup.total);
  });
  it("refuses net weight above gross weight and duplicate SKUs", async () => {
    const { c } = await as("manager");
    const bad = await c.call("admin.saveProduct", {
      ...draft,
      variants: [{ ...draft.variants[0]!, netWeight: 9999 }],
    });
    expect(!bad.ok && bad.error.code === "VALIDATION" && bad.error.issues.join()).toContain(
      "net weight",
    );
    await c.call("admin.saveProduct", draft);
    const dup = await c.call("admin.saveProduct", { ...draft, slug: "nila-2" });
    expect(!dup.ok && dup.error.code === "VALIDATION" && dup.error.issues.join()).toContain(
      "already in use",
    );
  });
  it("adjusts stock with a reason, audited", async () => {
    const { c } = await as("owner");
    const inv = await c.call("admin.inventory", {});
    const row = inv.ok ? inv.value.find((r) => !r.madeToOrder)! : null;
    const r = await c.call("admin.adjustStock", {
      productId: row!.productId,
      variantId: row!.variantId,
      stock: 7,
      reason: "Stock count",
    });
    expect(r.ok && r.value.find((x) => x.variantId === row!.variantId)!.stock).toBe(7);
    const log = await c.call("admin.audit", {});
    expect(log.ok && log.value[0]!.action).toBe("stock.adjust");
  });
});

describe("rate management", () => {
  it("previews the impact, and the published board then prices exactly as previewed", async () => {
    const { c } = await as("manager");
    const cur = await c.call("rates.current", {});
    if (!cur.ok) throw new Error();
    const gold = Math.round(cur.value.feed.board["24K"] / 100) + 200;
    const silver = Math.round(cur.value.feed.board.S999 / 100);
    const platinum = Math.round(cur.value.feed.board.PT950 / 100);
    const impact = await c.call("admin.rateImpact", { gold, silver, platinum });
    if (!impact.ok) throw new Error();
    expect(impact.value.summary.up).toBeGreaterThan(0);
    const row = impact.value.rows.find((r) => r.purity === "22K")!;
    expect((await c.call("admin.publishBoard", { gold, silver, platinum })).ok).toBe(true);
    const p = await c.call("catalog.product", { slug: row.slug });
    if (!p.ok) throw new Error();
    const v = p.value.product.variants.find((x) => x.sku === row.sku)!;
    const q = await c.call("pricing.quote", {
      productId: p.value.product.id,
      variantId: v.id,
      qty: 1,
    });
    expect(q.ok && q.value.breakup.total).toBe(row.after);
  });
  it("holds a scheduled board until its time, and can withdraw it", async () => {
    const { c, now } = await as("manager");
    const cur = await c.call("rates.current", {});
    if (!cur.ok) throw new Error();
    const gold = Math.round(cur.value.feed.board["24K"] / 100) + 300;
    const at = new Date(now.getTime() + 3 * 3_600_000).toISOString();
    const r = await c.call("admin.publishBoard", {
      gold,
      silver: 188,
      platinum: 5150,
      effectiveAt: at,
    });
    expect(r.ok).toBe(true);
    const after = await c.call("rates.current", {});
    expect(after.ok && after.value.current.source).not.toBe("board");
    const boards = await c.call("admin.rateBoards", {});
    const sched = boards.ok ? boards.value.boards.find((b) => b.status === "scheduled") : undefined;
    expect(sched).toBeDefined();
    expect((await c.call("admin.cancelBoard", { id: sched!.id })).ok).toBe(true);
  });
  it("refuses a board more than 7 days ahead", async () => {
    const { c, now } = await as("owner");
    const r = await c.call("admin.publishBoard", {
      gold: 13950,
      silver: 188,
      platinum: 5150,
      effectiveAt: new Date(now.getTime() + 9 * 86_400_000).toISOString(),
    });
    expect(r.ok).toBe(false);
  });
});

describe("returns", () => {
  it("lets a buyer request a return within the window, and a manager refund it", async () => {
    const { c, rt, now } = await as("shopper");
    const mine = await c.call("orders.mine", {});
    const delivered = mine.ok ? mine.value.find((o) => o.status === "delivered") : undefined;
    expect(delivered).toBeDefined();
    const r = await c.call("orders.requestReturn", {
      id: delivered!.id,
      kind: "return",
      reason: "The size runs small.",
    });
    expect(r.ok && r.value.status).toBe("return_requested");
    const m = client(rt, now);
    await m.call("auth.demo", { persona: "manager" });
    const done = await m.call("admin.resolveReturn", {
      id: delivered!.id,
      approve: true,
      note: "Inspected, hallmark intact",
    });
    expect(done.ok && done.value.status).toBe("refunded");
    expect(done.ok && done.value.refund?.amount).toBe(delivered!.totals.total);
    const pays = await c.call("account.payments", {});
    expect(pays.ok && pays.value.some((p) => p.status === "refunded")).toBe(true);
  });
  it("closes returns after the window", async () => {
    const { c } = await as("member");
    const mine = await c.call("orders.mine", {});
    const old = mine.ok ? mine.value.find((o) => o.status === "delivered") : undefined;
    const r = await c.call("orders.requestReturn", {
      id: old!.id,
      kind: "exchange",
      reason: "Would like a different size.",
    });
    expect(!r.ok && r.error.code).toBe("CONFLICT");
  });
});

describe("dashboard, payments and reports", () => {
  it("summarises the day for staff and lists every payment", async () => {
    const { c } = await as("staff");
    const d = await c.call("admin.dashboard", {});
    if (!d.ok) throw new Error(JSON.stringify(d.error));
    expect(d.value.today.orders).toBeGreaterThan(0);
    expect(d.value.alerts.length).toBeGreaterThan(0);
    const p = await c.call("admin.payments", {});
    expect(
      p.ok &&
        p.value.some((x) => x.kind === "instalment") &&
        p.value.some((x) => x.kind === "order"),
    ).toBe(true);
    expect((await c.call("admin.reports", { days: 30 })).ok).toBe(false);
  });
  it("gives the manager reports that add up", async () => {
    const { c } = await as("manager");
    const r = await c.call("admin.reports", { days: 30 });
    if (!r.ok) throw new Error();
    expect(r.value.days).toHaveLength(30);
    expect(r.value.days.reduce((s, d) => s + d.revenue, 0)).toBe(r.value.totals.revenue);
  });
});
