/**
 * Ports (ADR-0001). The core depends on these interfaces only; adapters live in src/adapters.
 * Every repository is implemented three times — memory, browser (IndexedDB), mysql — and all
 * three must pass tests/contract.
 */
import type { Category, Collection, Product } from "../domain/catalog";
import type { Metal } from "../domain/metal";
import type { RatePoint, RateSnapshot } from "../domain/rates";
import type { StoreSettings } from "../domain/settings";

export interface CatalogRepo {
  categories(): Promise<Category[]>;
  collections(): Promise<Collection[]>;
  /**
   * All products. The catalogue of a jeweller is small (hundreds to low thousands of designs),
   * so faceting and price filtering happen in the use-case on top of this list — prices depend
   * on live rates and cannot be indexed in the database anyway.
   */
  products(): Promise<Product[]>;
  productBySlug(slug: string): Promise<Product | null>;
  productById(id: string): Promise<Product | null>;
  saveProduct(p: Product): Promise<void>;
  saveCategory(c: Category): Promise<void>;
  saveCollection(c: Collection): Promise<void>;
}

export interface RateRepo {
  /** Admin-published board rates, newest first, bounded by `limit`. */
  boards(limit: number): Promise<RateSnapshot[]>;
  publish(s: RateSnapshot): Promise<void>;
}

export interface SettingsRepo {
  get(): Promise<StoreSettings | null>;
  save(s: StoreSettings): Promise<void>;
}

export interface Repos {
  catalog: CatalogRepo;
  rates: RateRepo;
  settings: SettingsRepo;
}

/** Source of market rates (simulated in the demo; a live feed in server mode). */
export interface MarketFeed {
  snapshot(at: Date): RateSnapshot;
  history(metal: Metal, from: string, to: string): RatePoint[];
}

export interface Clock {
  now(): Date;
}

export interface Ctx {
  repos: Repos;
  market: MarketFeed;
  clock: Clock;
}
