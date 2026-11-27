/**
 * IndexedDB via Dexie (browser mode). Aggregates are stored as documents; indexes cover the
 * lookups the ports need. Bump `SCHEMA_VERSION` with an upgrade() when shapes change
 * (docs/04 §6).
 */
import Dexie, { type EntityTable } from "dexie";
import type { Category, Collection, Product } from "@/core/domain/catalog";
import type { RateSnapshot } from "@/core/domain/rates";
import type { StoreSettings } from "@/core/domain/settings";

export const SCHEMA_VERSION = 1;

export interface KV<T = unknown> {
  key: string;
  value: T;
}

export class SwarnaDB extends Dexie {
  products!: EntityTable<Product, "id">;
  categories!: EntityTable<Category, "id">;
  collections!: EntityTable<Collection, "id">;
  boards!: EntityTable<RateSnapshot, "id">;
  kv!: EntityTable<KV, "key">;

  constructor(name = "swarna") {
    super(name);
    this.version(SCHEMA_VERSION).stores({
      products: "id, &slug, categoryId",
      categories: "id, &slug",
      collections: "id, &slug",
      boards: "id, at",
      kv: "key",
    });
  }
}
