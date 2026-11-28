import "server-only";
import { and, asc, desc, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { GoldColour, Purity } from "@/core/domain/metal";
import type { Gender, Hsn, Product, Variant } from "@/core/domain/catalog";
import type { RateSnapshot, RateSource } from "@/core/domain/rates";
import type { Milligrams, Paise } from "@/core/domain/units";
import type { Repos } from "@/core/ports";
import type { DB } from "./client";
import * as t from "./schema";

type ProductRow = typeof t.products.$inferSelect;
type VariantRow = typeof t.variants.$inferSelect;

function toVariant(r: VariantRow): Variant {
  return {
    id: r.id,
    sku: r.sku,
    purity: r.purity as Purity,
    ...(r.colour ? { colour: r.colour as GoldColour } : {}),
    ...(r.size ? { size: r.size } : {}),
    grossWeight: r.grossMg as Milligrams,
    netWeight: r.netMg as Milligrams,
    stones: r.stones,
    stock: r.stock,
    madeToOrder: r.madeToOrder,
    ...(r.huid ? { huid: r.huid } : {}),
  };
}

function toProduct(r: ProductRow, vs: VariantRow[], cols: string[]): Product {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    tagline: r.tagline,
    story: r.story,
    ...(r.craft ? { craft: r.craft } : {}),
    categoryId: r.categoryId,
    collectionIds: cols,
    gender: r.gender as Gender,
    occasions: r.occasions,
    making: r.making,
    otherCharges: r.otherCharges as Paise,
    model: r.model,
    ...(r.images?.length ? { images: r.images } : {}),
    variants: vs.sort((a, b) => a.position - b.position).map(toVariant),
    popularity: r.popularity,
    createdAt: r.createdAt.toISOString(),
    active: r.active,
  };
}

export function createMysqlRepos(db: DB): Repos {
  async function hydrate(rows: ProductRow[]): Promise<Product[]> {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const [vs, pcs] = await Promise.all([
      db.select().from(t.variants).where(inArray(t.variants.productId, ids)),
      db.select().from(t.productCollections).where(inArray(t.productCollections.productId, ids)),
    ]);
    return rows.map((r) =>
      toProduct(
        r,
        vs.filter((v) => v.productId === r.id),
        pcs
          .filter((c) => c.productId === r.id)
          .sort((a, b) => a.position - b.position)
          .map((c) => c.collectionId),
      ),
    );
  }
  const one = async (rows: ProductRow[]) => (await hydrate(rows))[0] ?? null;

  return {
    catalog: {
      categories: async () =>
        (await db.select().from(t.categories)).map((c) => ({ ...c, hsn: c.hsn as Hsn })),
      collections: () => db.select().from(t.collections),
      products: async () => hydrate(await db.select().from(t.products)),
      productBySlug: async (slug) =>
        one(await db.select().from(t.products).where(eq(t.products.slug, slug))),
      productById: async (id) =>
        one(await db.select().from(t.products).where(eq(t.products.id, id))),

      async saveProduct(p) {
        const row = {
          id: p.id,
          slug: p.slug,
          name: p.name,
          tagline: p.tagline,
          story: p.story,
          craft: p.craft ?? null,
          categoryId: p.categoryId,
          gender: p.gender,
          occasions: p.occasions,
          making: p.making,
          otherCharges: p.otherCharges,
          model: p.model,
          images: p.images ?? null,
          popularity: p.popularity,
          createdAt: new Date(p.createdAt),
          active: p.active,
        };
        await db.transaction(async (tx) => {
          await tx.insert(t.products).values(row).onDuplicateKeyUpdate({ set: row });
          const ids = p.variants.map((v) => v.id);
          await tx
            .delete(t.variants)
            .where(
              ids.length
                ? and(eq(t.variants.productId, p.id), notInArray(t.variants.id, ids))
                : eq(t.variants.productId, p.id),
            );
          for (const [position, v] of p.variants.entries()) {
            const vr = {
              id: v.id,
              productId: p.id,
              position,
              sku: v.sku,
              purity: v.purity,
              colour: v.colour ?? null,
              size: v.size ?? null,
              grossMg: v.grossWeight,
              netMg: v.netWeight,
              stones: v.stones,
              stock: v.stock,
              madeToOrder: v.madeToOrder,
              huid: v.huid ?? null,
            };
            await tx.insert(t.variants).values(vr).onDuplicateKeyUpdate({ set: vr });
          }
          await tx.delete(t.productCollections).where(eq(t.productCollections.productId, p.id));
          if (p.collectionIds.length)
            await tx.insert(t.productCollections).values(
              p.collectionIds.map((collectionId, position) => ({
                productId: p.id,
                collectionId,
                position,
              })),
            );
        });
      },
      saveCategory: async (c) =>
        void (await db.insert(t.categories).values(c).onDuplicateKeyUpdate({ set: c })),
      saveCollection: async (c) =>
        void (await db.insert(t.collections).values(c).onDuplicateKeyUpdate({ set: c })),
    },

    rates: {
      async boards(limit) {
        const rows = await db
          .select()
          .from(t.rateBoards)
          .orderBy(desc(t.rateBoards.at))
          .limit(limit);
        return rows.map((r): RateSnapshot => ({
          id: r.id,
          at: r.at.toISOString(),
          source: r.source as RateSource,
          board: r.board,
        }));
      },
      remove: async (id) => void (await db.delete(t.rateBoards).where(eq(t.rateBoards.id, id))),
      async publish(s) {
        const row = { id: s.id, at: new Date(s.at), source: s.source, board: s.board };
        await db.insert(t.rateBoards).values(row).onDuplicateKeyUpdate({ set: row });
      },
    },

    settings: {
      get: async () =>
        (await db.select().from(t.settings).where(eq(t.settings.key, "store")))[0]?.value ?? null,
      save: async (s) =>
        void (await db
          .insert(t.settings)
          .values({ key: "store", value: s })
          .onDuplicateKeyUpdate({ set: { value: s } })),
    },

    users: {
      byId: async (id) =>
        (await db.select().from(t.users).where(eq(t.users.id, id)))[0]?.doc ?? null,
      byPhone: async (phone) =>
        (await db.select().from(t.users).where(eq(t.users.phone, phone)))[0]?.doc ?? null,
      async save(u) {
        const row = {
          id: u.id,
          phone: u.phone,
          role: u.role,
          createdAt: new Date(u.createdAt),
          doc: u,
        };
        await db.insert(t.users).values(row).onDuplicateKeyUpdate({ set: row });
      },
      list: async () =>
        (await db.select().from(t.users).orderBy(asc(t.users.createdAt))).map((r) => r.doc),
      remove: async (id) => void (await db.delete(t.users).where(eq(t.users.id, id))),
    },

    sessions: {
      async create(s) {
        await db.insert(t.sessions).values({
          tokenHash: s.tokenHash,
          userId: s.userId,
          createdAt: new Date(s.createdAt),
          expiresAt: new Date(s.expiresAt),
        });
      },
      async get(h) {
        const r = (await db.select().from(t.sessions).where(eq(t.sessions.tokenHash, h)))[0];
        return r
          ? {
              tokenHash: r.tokenHash,
              userId: r.userId,
              createdAt: r.createdAt.toISOString(),
              expiresAt: r.expiresAt.toISOString(),
            }
          : null;
      },
      revoke: async (h) => void (await db.delete(t.sessions).where(eq(t.sessions.tokenHash, h))),
      revokeAll: async (userId) =>
        void (await db.delete(t.sessions).where(eq(t.sessions.userId, userId))),
    },

    otps: {
      put: async (c) =>
        void (await db
          .insert(t.otpChallenges)
          .values({ phone: c.phone, doc: c })
          .onDuplicateKeyUpdate({ set: { doc: c } })),
      get: async (phone) =>
        (await db.select().from(t.otpChallenges).where(eq(t.otpChallenges.phone, phone)))[0]?.doc ??
        null,
      remove: async (phone) =>
        void (await db.delete(t.otpChallenges).where(eq(t.otpChallenges.phone, phone))),
    },

    orders: {
      async save(o) {
        const row = {
          id: o.id,
          number: o.number,
          idempotencyKey: o.idempotencyKey,
          userId: o.userId ?? null,
          status: o.status,
          total: o.totals.total,
          createdAt: new Date(o.createdAt),
          doc: o,
        };
        await db.insert(t.orders).values(row).onDuplicateKeyUpdate({ set: row });
      },
      byId: async (id) =>
        (await db.select().from(t.orders).where(eq(t.orders.id, id)))[0]?.doc ?? null,
      byIdempotencyKey: async (k) =>
        (await db.select().from(t.orders).where(eq(t.orders.idempotencyKey, k)))[0]?.doc ?? null,
      byUser: async (userId) =>
        (
          await db
            .select()
            .from(t.orders)
            .where(eq(t.orders.userId, userId))
            .orderBy(desc(t.orders.createdAt))
        ).map((r) => r.doc),
      list: async () =>
        (await db.select().from(t.orders).orderBy(desc(t.orders.createdAt))).map((r) => r.doc),
    },

    schemes: {
      plans: async () => (await db.select().from(t.schemePlans)).map((r) => r.doc),
      savePlan: async (p) =>
        void (await db
          .insert(t.schemePlans)
          .values({ id: p.id, doc: p })
          .onDuplicateKeyUpdate({ set: { doc: p } })),
      async enrolments(f) {
        const q = db.select().from(t.schemeEnrolments);
        const rows = await (
          f?.userId ? q.where(eq(t.schemeEnrolments.userId, f.userId)) : q
        ).orderBy(asc(t.schemeEnrolments.createdAt));
        return rows.map((r) => r.doc);
      },
      enrolment: async (id) =>
        (await db.select().from(t.schemeEnrolments).where(eq(t.schemeEnrolments.id, id)))[0]?.doc ??
        null,
      async saveEnrolment(e) {
        const row = {
          id: e.id,
          number: e.number,
          userId: e.userId,
          planId: e.planId,
          status: e.status,
          createdAt: new Date(e.createdAt),
          doc: e,
        };
        await db.insert(t.schemeEnrolments).values(row).onDuplicateKeyUpdate({ set: row });
      },
      async entries(ids) {
        if (ids && !ids.length) return [];
        const q = db.select().from(t.schemeLedger);
        const rows = await (ids ? q.where(inArray(t.schemeLedger.enrolmentId, ids)) : q).orderBy(
          asc(t.schemeLedger.at),
          asc(t.schemeLedger.id),
        );
        return rows.map((r) => r.doc);
      },
      async append(e) {
        await db
          .insert(t.schemeLedger)
          .ignore()
          .values({
            id: e.id,
            enrolmentId: e.enrolmentId,
            at: new Date(e.at),
            kind: e.kind,
            doc: e,
          });
      },
    },

    audit: {
      async append(e) {
        await db.insert(t.auditLog).values({
          id: e.id,
          at: new Date(e.at),
          actorId: e.actorId,
          action: e.action,
          subject: e.subject,
          detail: e.detail ?? null,
        });
      },
      async list(limit) {
        const rows = await db.select().from(t.auditLog).orderBy(desc(t.auditLog.at)).limit(limit);
        return rows.map((r) => ({
          id: r.id,
          at: r.at.toISOString(),
          actorId: r.actorId,
          action: r.action,
          subject: r.subject,
          ...(r.detail ? { detail: r.detail } : {}),
        }));
      },
    },

    counters: {
      // The classic MySQL sequence: LAST_INSERT_ID(expr) is per-connection, so both statements
      // run on one pinned connection inside a transaction.
      next: (name) =>
        db.transaction(async (tx) => {
          await tx.execute(
            sql`INSERT INTO counters (name, value) VALUES (${name}, LAST_INSERT_ID(1)) ON DUPLICATE KEY UPDATE value = LAST_INSERT_ID(value + 1)`,
          );
          const [rows] = (await tx.execute(sql`SELECT LAST_INSERT_ID() AS n`)) as unknown as [
            { n: number | string }[],
          ];
          return Number(rows[0]!.n);
        }),
    },
  };
}
