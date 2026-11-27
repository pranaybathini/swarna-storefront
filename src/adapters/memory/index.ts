/**
 * In-memory adapter: the reference implementation of every port. Used by unit tests and for
 * server rendering in browser mode (read-only view of the seed).
 */
import type { Category, Collection, Product } from "@/core/domain/catalog";
import type { RateSnapshot } from "@/core/domain/rates";
import type { StoreSettings } from "@/core/domain/settings";
import type { Repos } from "@/core/ports";

const clone = <T>(x: T): T => structuredClone(x);

export function createMemoryRepos(): Repos {
  const products = new Map<string, Product>();
  const categories = new Map<string, Category>();
  const collections = new Map<string, Collection>();
  const boards: RateSnapshot[] = [];
  let settings: StoreSettings | null = null;

  return {
    catalog: {
      categories: async () => [...categories.values()].map(clone),
      collections: async () => [...collections.values()].map(clone),
      products: async () => [...products.values()].map(clone),
      productBySlug: async (slug) => clone([...products.values()].find((p) => p.slug === slug) ?? null),
      productById: async (id) => clone(products.get(id) ?? null),
      saveProduct: async (p) => void products.set(p.id, clone(p)),
      saveCategory: async (c) => void categories.set(c.id, clone(c)),
      saveCollection: async (c) => void collections.set(c.id, clone(c)),
    },
    rates: {
      boards: async (limit) => [...boards].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit).map(clone),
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
  };
}
