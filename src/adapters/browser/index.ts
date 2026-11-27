import type { StoreSettings } from "@/core/domain/settings";
import type { Repos } from "@/core/ports";
import { SwarnaDB } from "./db";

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
    },
    settings: {
      get: async () => ((await db.kv.get("settings"))?.value as StoreSettings | undefined) ?? null,
      save: async (s) => void (await db.kv.put({ key: "settings", value: s })),
    },
  };
}

export { SwarnaDB };
