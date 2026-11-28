/**
 * In-memory adapter: the reference implementation of every port. Used by unit tests and for
 * server rendering in browser mode (read-only view of the seed).
 */
import type { Category, Collection, Product } from "@/core/domain/catalog";
import type { RateSnapshot } from "@/core/domain/rates";
import type { StoreSettings } from "@/core/domain/settings";
import type { OtpChallenge, Session, User } from "@/core/domain/identity";
import type { Order } from "@/core/domain/order";
import type { Enrolment, LedgerEntry, SchemePlan } from "@/core/domain/scheme";
import type { AuditEntry, Repos } from "@/core/ports";

const clone = <T>(x: T): T => structuredClone(x);

export function createMemoryRepos(): Repos {
  const products = new Map<string, Product>();
  const categories = new Map<string, Category>();
  const collections = new Map<string, Collection>();
  const boards: RateSnapshot[] = [];
  let settings: StoreSettings | null = null;
  const users = new Map<string, User>();
  const sessions = new Map<string, Session>();
  const otps = new Map<string, OtpChallenge>();
  const orders = new Map<string, Order>();
  const plans = new Map<string, SchemePlan>();
  const enrolments = new Map<string, Enrolment>();
  const ledger: LedgerEntry[] = [];
  const audit: AuditEntry[] = [];
  const counters = new Map<string, number>();

  return {
    catalog: {
      categories: async () => [...categories.values()].map(clone),
      collections: async () => [...collections.values()].map(clone),
      products: async () => [...products.values()].map(clone),
      productBySlug: async (slug) =>
        clone([...products.values()].find((p) => p.slug === slug) ?? null),
      productById: async (id) => clone(products.get(id) ?? null),
      saveProduct: async (p) => void products.set(p.id, clone(p)),
      saveCategory: async (c) => void categories.set(c.id, clone(c)),
      saveCollection: async (c) => void collections.set(c.id, clone(c)),
    },
    rates: {
      boards: async (limit) =>
        [...boards]
          .sort((a, b) => b.at.localeCompare(a.at))
          .slice(0, limit)
          .map(clone),
      remove: async (id) => {
        const i = boards.findIndex((b) => b.id === id);
        if (i >= 0) boards.splice(i, 1);
      },
      publish: async (s) => {
        const i = boards.findIndex((b) => b.id === s.id);
        if (i >= 0) boards[i] = clone(s);
        else boards.push(clone(s));
      },
    },
    settings: {
      get: async () => clone(settings),
      save: async (s) => void (settings = clone(s)),
    },
    users: {
      byId: async (id) => clone(users.get(id) ?? null),
      byPhone: async (phone) => clone([...users.values()].find((u) => u.phone === phone) ?? null),
      save: async (u) => void users.set(u.id, clone(u)),
      list: async () =>
        [...users.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(clone),
      remove: async (id) => void users.delete(id),
    },
    sessions: {
      create: async (x) => void sessions.set(x.tokenHash, clone(x)),
      get: async (h) => clone(sessions.get(h) ?? null),
      revoke: async (h) => void sessions.delete(h),
      revokeAll: async (userId) => {
        for (const [h, x] of sessions) if (x.userId === userId) sessions.delete(h);
      },
    },
    otps: {
      put: async (c) => void otps.set(c.phone, clone(c)),
      get: async (phone) => clone(otps.get(phone) ?? null),
      remove: async (phone) => void otps.delete(phone),
    },
    orders: {
      save: async (o) => void orders.set(o.id, clone(o)),
      byId: async (id) => clone(orders.get(id) ?? null),
      byIdempotencyKey: async (k) =>
        clone([...orders.values()].find((o) => o.idempotencyKey === k) ?? null),
      byUser: async (userId) =>
        [...orders.values()]
          .filter((o) => o.userId === userId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map(clone),
      list: async () =>
        [...orders.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(clone),
    },
    schemes: {
      plans: async () => [...plans.values()].map(clone),
      savePlan: async (x) => void plans.set(x.id, clone(x)),
      enrolments: async (f) =>
        [...enrolments.values()]
          .filter((e) => !f?.userId || e.userId === f.userId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          .map(clone),
      enrolment: async (id) => clone(enrolments.get(id) ?? null),
      saveEnrolment: async (e) => void enrolments.set(e.id, clone(e)),
      entries: async (ids) =>
        ledger
          .filter((x) => !ids || ids.includes(x.enrolmentId))
          .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id))
          .map(clone),
      append: async (e) => {
        if (!ledger.some((x) => x.id === e.id)) ledger.push(clone(e));
      },
    },
    audit: {
      append: async (e) => void audit.push(clone(e)),
      list: async (limit) =>
        [...audit]
          .sort((a, b) => b.at.localeCompare(a.at))
          .slice(0, limit)
          .map(clone),
    },
    counters: {
      next: async (name) => {
        const n = (counters.get(name) ?? 0) + 1;
        counters.set(name, n);
        return n;
      },
    },
  };
}
