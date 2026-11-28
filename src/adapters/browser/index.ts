import type { StoreSettings } from "@/core/domain/settings";
import type { Repos } from "@/core/ports";
import { SwarnaDB } from "./db";

const byAt = <T extends { at: string; id: string }>(a: T, b: T) =>
  a.at.localeCompare(b.at) || a.id.localeCompare(b.id);

export function createBrowserRepos(db: SwarnaDB): Repos {
  return {
    catalog: {
      categories: () => db.categories.toArray(),
      collections: () => db.collections.toArray(),
      products: () => db.products.toArray(),
      productBySlug: async (slug) => (await db.products.where("slug").equals(slug).first()) ?? null,
      productById: async (id) => (await db.products.get(id)) ?? null,
      saveProduct: async (p) => void (await db.products.put(p)),
      saveCategory: async (c) => void (await db.categories.put(c)),
      saveCollection: async (c) => void (await db.collections.put(c)),
    },
    rates: {
      boards: (limit) => db.boards.orderBy("at").reverse().limit(limit).toArray(),
      publish: async (s) => void (await db.boards.put(s)),
      remove: async (id) => void (await db.boards.delete(id)),
    },
    settings: {
      get: async () => ((await db.kv.get("settings"))?.value as StoreSettings | undefined) ?? null,
      save: async (s) => void (await db.kv.put({ key: "settings", value: s })),
    },
    users: {
      byId: async (id) => (await db.users.get(id)) ?? null,
      byPhone: async (phone) => (await db.users.where("phone").equals(phone).first()) ?? null,
      save: async (u) => void (await db.users.put(u)),
      list: async () =>
        (await db.users.toArray()).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      remove: async (id) => void (await db.users.delete(id)),
    },
    sessions: {
      create: async (s) => void (await db.sessions.put(s)),
      get: async (h) => (await db.sessions.get(h)) ?? null,
      revoke: async (h) => void (await db.sessions.delete(h)),
      revokeAll: async (userId) => void (await db.sessions.where("userId").equals(userId).delete()),
    },
    otps: {
      put: async (c) => void (await db.otps.put(c)),
      get: async (phone) => (await db.otps.get(phone)) ?? null,
      remove: async (phone) => void (await db.otps.delete(phone)),
    },
    orders: {
      save: async (o) => void (await db.orders.put(o)),
      byId: async (id) => (await db.orders.get(id)) ?? null,
      byIdempotencyKey: async (k) =>
        (await db.orders.where("idempotencyKey").equals(k).first()) ?? null,
      byUser: async (userId) =>
        (await db.orders.where("userId").equals(userId).toArray()).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        ),
      list: async () => await db.orders.orderBy("createdAt").reverse().toArray(),
    },
    schemes: {
      plans: () => db.plans.toArray(),
      savePlan: async (p) => void (await db.plans.put(p)),
      enrolments: async (f) =>
        (f?.userId
          ? await db.enrolments.where("userId").equals(f.userId).toArray()
          : await db.enrolments.toArray()
        ).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      enrolment: async (id) => (await db.enrolments.get(id)) ?? null,
      saveEnrolment: async (e) => void (await db.enrolments.put(e)),
      entries: async (ids) =>
        (ids
          ? await db.ledger.where("enrolmentId").anyOf(ids).toArray()
          : await db.ledger.toArray()
        ).sort(byAt),
      append: async (e) => {
        await db.transaction("rw", db.ledger, async () => {
          if (!(await db.ledger.get(e.id))) await db.ledger.add(e);
        });
      },
    },
    audit: {
      append: async (e) => void (await db.audit.put(e)),
      list: (limit) => db.audit.orderBy("at").reverse().limit(limit).toArray(),
    },
    counters: {
      next: (name) =>
        db.transaction("rw", db.kv, async () => {
          const key = `counter:${name}`;
          const n = (((await db.kv.get(key))?.value as number | undefined) ?? 0) + 1;
          await db.kv.put({ key, value: n });
          return n;
        }),
    },
  };
}

export { SwarnaDB };
