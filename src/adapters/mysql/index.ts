import "server-only";
import { and, desc, eq, inArray, notInArray } from "drizzle-orm";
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
        pcs.filter((c) => c.productId === r.id).sort((a, b) => a.position - b.position).map((c) => c.collectionId),
      ),
    );
  }
  const one = async (rows: ProductRow[]) => (await hydrate(rows))[0] ?? null;

  return {
    catalog: {
      categories: async () => (await db.select().from(t.categories)).map((c) => ({ ...c, hsn: c.hsn as Hsn })),
      collections: () => db.select().from(t.collections),
      products: async () => hydrate(await db.select().from(t.products)),
      productBySlug: async (slug) => one(await db.select().from(t.products).where(eq(t.products.slug, slug))),
      productById: async (id) => one(await db.select().from(t.products).where(eq(t.products.id, id))),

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
          popularity: p.popularity,
          createdAt: new Date(p.createdAt),
          active: p.active,
        };
        await db.transaction(async (tx) => {
          await tx.insert(t.products).values(row).onDuplicateKeyUpdate({ set: row });
          const ids = p.variants.map((v) => v.id);
          await tx
            .delete(t.variants)
            .where(ids.length ? and(eq(t.variants.productId, p.id), notInArray(t.variants.id, ids)) : eq(t.variants.productId, p.id));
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
            await tx.insert(t.productCollections).values(p.collectionIds.map((collectionId, position) => ({ productId: p.id, collectionId, position })));
        });
      },
      saveCategory: async (c) => void (await db.insert(t.categories).values(c).onDuplicateKeyUpdate({ set: c })),
      saveCollection: async (c) => void (await db.insert(t.collections).values(c).onDuplicateKeyUpdate({ set: c })),
    },

    rates: {
      async boards(limit) {
        const rows = await db.select().from(t.rateBoards).orderBy(desc(t.rateBoards.at)).limit(limit);
        return rows.map((r): RateSnapshot => ({ id: r.id, at: r.at.toISOString(), source: r.source as RateSource, board: r.board }));
      },
      async publish(s) {
        const row = { id: s.id, at: new Date(s.at), source: s.source, board: s.board };
        await db.insert(t.rateBoards).values(row).onDuplicateKeyUpdate({ set: row });
      },
    },

    settings: {
      get: async () => (await db.select().from(t.settings).where(eq(t.settings.key, "store")))[0]?.value ?? null,
      save: async (s) => void (await db.insert(t.settings).values({ key: "store", value: s }).onDuplicateKeyUpdate({ set: { value: s } })),
    },
  };
}
