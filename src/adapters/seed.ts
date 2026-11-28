import { categories, collections, products } from "@seed/catalog";
import { DEFAULT_SETTINGS } from "@/core/domain/settings";
import type { Repos } from "@/core/ports";

/** Idempotent: saving is an upsert in every adapter. */
export async function seedRepos(repos: Repos): Promise<{ products: number }> {
  for (const c of categories) await repos.catalog.saveCategory(c);
  for (const c of collections) await repos.catalog.saveCollection(c);
  for (const p of products) await repos.catalog.saveProduct(p);
  if (!(await repos.settings.get())) await repos.settings.save(DEFAULT_SETTINGS);
  return { products: products.length };
}
