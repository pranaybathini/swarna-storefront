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
import type { User } from "@/core/domain/identity";
import type { Order } from "@/core/domain/order";
import type { Enrolment, LedgerEntry, SchemePlan } from "@/core/domain/scheme";
import { quote } from "@/core/domain/pricing";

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
        expect((await repos.catalog.productBySlug("taara-solitaire-ring"))?.id).toBe(
          "taara-solitaire-ring",
        );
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
        const s1: RateSnapshot = {
          ...simulatedSnapshot(new Date("2026-11-26T05:00:00Z")),
          id: "b1",
          source: "board",
        };
        const s2: RateSnapshot = {
          ...simulatedSnapshot(new Date("2026-11-27T05:00:00Z")),
          id: "b2",
          source: "board",
        };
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
      it("removes a board by id", async () => {
        await repos.rates.remove("b2");
        expect((await repos.rates.boards(5)).map((b) => b.id)).not.toContain("b2");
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
    describe("users, sessions and OTPs", () => {
      const u: User = {
        id: "u_test",
        phone: "9811122233",
        role: "customer",
        createdAt: "2026-11-01T10:00:00.000Z",
        addresses: [
          {
            name: "A",
            phone: "9811122233",
            line1: "1 Road",
            city: "Pune",
            state: "27",
            pin: "411001",
          },
        ],
        consents: { marketing: false, reminders: true },
        kyc: {
          fullName: "Asha K",
          dob: "1990-05-01",
          email: "a@example.com",
          pan: "ABCPK1234F",
          address: {
            name: "Asha K",
            phone: "9811122233",
            line1: "1 Road",
            city: "Pune",
            state: "27",
            pin: "411001",
          },
          nominee: { name: "Ravi K", relation: "Spouse" },
          submittedAt: "2026-11-01T10:05:00.000Z",
        },
      };
      it("round-trips a user by id and phone", async () => {
        await repos.users.save(u);
        expect(await repos.users.byId(u.id)).toEqual(u);
        expect(await repos.users.byPhone(u.phone)).toEqual(u);
        expect(await repos.users.byPhone("9000099999")).toBeNull();
        await repos.users.save({ ...u, name: "Asha" });
        expect((await repos.users.list()).filter((x) => x.id === u.id)).toHaveLength(1);
      });
      it("creates, finds and revokes sessions", async () => {
        const s = {
          tokenHash: "a".repeat(64),
          userId: u.id,
          createdAt: "2026-11-01T10:00:00.000Z",
          expiresAt: "2026-12-01T10:00:00.000Z",
        };
        await repos.sessions.create(s);
        await repos.sessions.create({ ...s, tokenHash: "b".repeat(64) });
        expect(await repos.sessions.get(s.tokenHash)).toEqual(s);
        await repos.sessions.revoke(s.tokenHash);
        expect(await repos.sessions.get(s.tokenHash)).toBeNull();
        await repos.sessions.revokeAll(u.id);
        expect(await repos.sessions.get("b".repeat(64))).toBeNull();
      });
      it("keeps one OTP challenge per phone", async () => {
        const c = {
          phone: u.phone,
          codeHash: "h1",
          sentAt: "2026-11-01T10:00:00.000Z",
          expiresAt: "2026-11-01T10:05:00.000Z",
          attempts: 0,
        };
        await repos.otps.put(c);
        await repos.otps.put({ ...c, codeHash: "h2", attempts: 1 });
        expect(await repos.otps.get(u.phone)).toEqual({ ...c, codeHash: "h2", attempts: 1 });
        await repos.otps.remove(u.phone);
        expect(await repos.otps.get(u.phone)).toBeNull();
      });
    });

    describe("orders", () => {
      it("saves, finds by idempotency key and lists newest first", async () => {
        const p = (await repos.catalog.productById("om-pendant"))!;
        const v = p.variants[0]!;
        const breakup = quote({
          product: p,
          variant: v,
          rates: simulatedSnapshot(new Date("2026-11-27T05:00:00Z")),
          gst: DEFAULT_SETTINGS.gst,
          supply: { storeState: "36" },
        });
        const o: Order = {
          id: "o1",
          number: "SW-260001",
          userId: "u_test",
          contact: { name: "Asha", phone: "9811122233", email: "a@example.com" },
          shipTo: {
            name: "Asha",
            phone: "9811122233",
            line1: "1 Road",
            city: "Pune",
            state: "27",
            pin: "411001",
          },
          lines: [
            {
              productId: p.id,
              variantId: v.id,
              name: p.name,
              slug: p.slug,
              sku: v.sku,
              purity: v.purity,
              detail: "22K",
              qty: 1,
              quoteId: "q1",
              breakup,
            },
          ],
          totals: {
            total: breakup.total,
            savings: breakup.savings,
            schemeCredit: 0 as never,
            payable: breakup.total,
          },
          payments: [],
          status: "pending_payment",
          timeline: [{ status: "pending_payment", at: "2026-11-27T05:00:00.000Z" }],
          idempotencyKey: "k-1",
          createdAt: "2026-11-27T05:00:00.000Z",
        };
        await repos.orders.save(o);
        await repos.orders.save({
          ...o,
          id: "o2",
          number: "SW-260002",
          idempotencyKey: "k-2",
          createdAt: "2026-11-27T06:00:00.000Z",
        });
        expect(await repos.orders.byIdempotencyKey("k-1")).toEqual(o);
        expect((await repos.orders.byUser("u_test")).map((x) => x.id)).toEqual(["o2", "o1"]);
        await repos.orders.save({ ...o, status: "paid" });
        expect((await repos.orders.byId("o1"))?.status).toBe("paid");
        expect(await repos.orders.byId("nope")).toBeNull();
      });
    });

    describe("schemes", () => {
      const plan: SchemePlan = {
        id: "p_test",
        name: "Test",
        tagline: "",
        kind: "weight",
        purity: "22K",
        benefit: { kind: "bonus-instalment", count: 1 },
        graceDays: 7,
        maxLate: 1,
        redeemWindowDays: 60,
        earlyClosureAfter: 3,
        tenures: [10],
        minInstalment: 200_000 as never,
        maxInstalment: 10_000_000 as never,
        step: 50_000 as never,
        fixedInstalment: true,
        active: true,
      };
      const e: Enrolment = {
        id: "en_test",
        number: "SW-ST-000001",
        planId: plan.id,
        planName: plan.name,
        userId: "u_test",
        terms: {
          kind: "weight",
          purity: "22K",
          benefit: plan.benefit,
          graceDays: 7,
          maxLate: 1,
          redeemWindowDays: 60,
          earlyClosureAfter: 3,
        },
        instalment: 500_000 as never,
        tenureMonths: 10,
        startDate: "2026-01-10",
        status: "active",
        createdAt: "2026-01-10T05:00:00.000Z",
      };
      it("stores plans and enrolments", async () => {
        await repos.schemes.savePlan(plan);
        expect((await repos.schemes.plans()).find((x) => x.id === plan.id)).toEqual(plan);
        await repos.schemes.saveEnrolment(e);
        expect(await repos.schemes.enrolment(e.id)).toEqual(e);
        expect(await repos.schemes.enrolments({ userId: "u_test" })).toEqual([e]);
        await repos.schemes.saveEnrolment({ ...e, status: "closed-early" });
        expect((await repos.schemes.enrolment(e.id))?.status).toBe("closed-early");
      });
      it("appends ledger entries in time order and ignores duplicates", async () => {
        const a: LedgerEntry = {
          id: "l2",
          enrolmentId: e.id,
          at: "2026-02-10T05:00:00.000Z",
          kind: "instalment",
          month: 2,
          amount: 500_000 as never,
          ref: "p2",
          rateSnapshotId: "r",
          rate: 1_270_000 as never,
          mg: 393 as never,
          residual: 890 as never,
        };
        const b: LedgerEntry = {
          id: "l1",
          enrolmentId: e.id,
          at: "2026-01-10T05:00:00.000Z",
          kind: "instalment",
          month: 1,
          amount: 500_000 as never,
          ref: "p1",
        };
        await repos.schemes.append(a);
        await repos.schemes.append(b);
        await repos.schemes.append({ ...b, amount: 1 as never });
        expect(await repos.schemes.entries([e.id])).toEqual([b, a]);
        expect(await repos.schemes.entries([])).toEqual([]);
      });
    });

    describe("audit and counters", () => {
      it("counts up per name", async () => {
        expect(await repos.counters.next("t")).toBe(1);
        expect(await repos.counters.next("t")).toBe(2);
        expect(await repos.counters.next("other")).toBe(1);
      });
      it("lists audit newest first", async () => {
        await repos.audit.append({
          id: "a1",
          at: "2026-11-01T10:00:00.000Z",
          actorId: "o",
          action: "pii.reveal",
          subject: "u_test",
        });
        await repos.audit.append({
          id: "a2",
          at: "2026-11-02T10:00:00.000Z",
          actorId: "o",
          action: "rates.publish",
          subject: "b1",
          detail: "22K 12,000",
        });
        expect((await repos.audit.list(5)).map((x) => x.id)).toEqual(["a2", "a1"]);
      });
    });
  });
}
