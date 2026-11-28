import MiniSearch from "minisearch";
import {
  primaryVariant,
  type Category,
  type Collection,
  type ModelRecipe,
  type Product,
  type StoneKind,
  type Variant,
} from "../domain/catalog";
import { PURITIES, type GoldColour, type Metal, type Purity } from "../domain/metal";
import { quote } from "../domain/pricing";
import type { RateSnapshot } from "../domain/rates";
import type { StoreSettings } from "../domain/settings";
import { err, ok, type Result } from "../domain/result";
import { rupees, type Milligrams, type Paise } from "../domain/units";
import type { Ctx } from "../ports";
import type { CatalogQuery } from "../schemas";
import { currentRates } from "./rates";
import { getSettings } from "./settings";

export interface ProductCard {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  categoryId: string;
  variantId: string;
  purity: Purity;
  metal: Metal;
  colour?: GoldColour;
  netWeight: Milligrams;
  stoneKinds: StoneKind[];
  labGrown: boolean;
  price: Paise;
  inStock: boolean;
  madeToOrder: boolean;
  model: ModelRecipe;
  /** A photograph of the piece, when the store has one; otherwise the 3D render is the picture. */
  photo?: { src: string; alt: string };
  isNew: boolean;
}

export interface Facet<T extends string = string> {
  value: T;
  count: number;
}

export interface CatalogPage {
  items: ProductCard[];
  total: number;
  page: number;
  pageSize: number;
  facets: {
    category: Facet[];
    metal: Facet<Metal>[];
    purity: Facet<Purity>[];
    stone: Facet<StoneKind>[];
    gender: Facet[];
    occasion: Facet[];
    price: { min: Paise; max: Paise };
  };
  rates: { id: string; at: string };
}

const NEW_DAYS = 45;

function card(
  p: Product,
  v: Variant,
  rates: RateSnapshot,
  s: StoreSettings,
  now: Date,
): ProductCard {
  const b = quote({ product: p, variant: v, rates, gst: s.gst, supply: { storeState: s.state } });
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    tagline: p.tagline,
    categoryId: p.categoryId,
    variantId: v.id,
    purity: v.purity,
    metal: PURITIES[v.purity].metal,
    ...(v.colour ? { colour: v.colour } : {}),
    netWeight: v.netWeight,
    stoneKinds: [...new Set(v.stones.map((x) => x.kind))],
    labGrown: v.stones.some((x) => x.labGrown),
    price: b.total,
    inStock: p.variants.some((x) => x.stock > 0),
    madeToOrder: p.variants.every((x) => x.stock === 0 && x.madeToOrder),
    model: p.model,
    ...(p.images?.[0] ? { photo: p.images[0] } : {}),
    isNew: now.getTime() - Date.parse(p.createdAt) < NEW_DAYS * 86_400_000,
  };
}

function search(products: Product[], q: string, cats: Category[], cols: Collection[]): Set<string> {
  const catName = new Map(cats.map((c) => [c.id, `${c.name} ${c.title}`]));
  const colName = new Map(cols.map((c) => [c.id, c.name]));
  const ms = new MiniSearch({
    fields: ["name", "tagline", "story", "category", "collections", "stones", "purity", "craft"],
    searchOptions: {
      prefix: true,
      fuzzy: 0.2,
      boost: { name: 3, category: 2 },
      combineWith: "AND",
    },
  });
  ms.addAll(
    products.map((p) => ({
      id: p.id,
      name: p.name,
      tagline: p.tagline,
      story: p.story,
      craft: p.craft ?? "",
      category: catName.get(p.categoryId) ?? "",
      collections: p.collectionIds.map((id) => colName.get(id) ?? "").join(" "),
      stones: [...new Set(p.variants.flatMap((v) => v.stones.map((s) => s.kind)))].join(" "),
      purity: [
        ...new Set(
          p.variants.map(
            (v) => `${v.purity} ${PURITIES[v.purity].label} ${PURITIES[v.purity].metal}`,
          ),
        ),
      ].join(" "),
    })),
  );
  return new Set(ms.search(q).map((r) => String(r.id)));
}

const count = <T extends string>(values: T[]): Facet<T>[] => {
  const m = new Map<T, number>();
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()]
    .map(([value, c]) => ({ value, count: c }))
    .sort((a, b) => b.count - a.count);
};

export async function listProducts(ctx: Ctx, q: CatalogQuery): Promise<CatalogPage> {
  const [all, cats, cols, rates, settings] = await Promise.all([
    ctx.repos.catalog.products(),
    ctx.repos.catalog.categories(),
    ctx.repos.catalog.collections(),
    currentRates(ctx),
    getSettings(ctx),
  ]);
  const now = ctx.clock.now();
  const category = q.category ? cats.find((c) => c.slug === q.category) : undefined;
  const collection = q.collection ? cols.find((c) => c.slug === q.collection) : undefined;
  const hits = q.q ? search(all, q.q, cats, cols) : null;

  // Scope = category/collection/search. Facets are counted within scope, before attribute filters,
  // so a user can always widen a filter they've narrowed.
  const scoped = all.filter(
    (p) =>
      p.active &&
      (!q.category || p.categoryId === category?.id) &&
      (!q.collection || (collection && p.collectionIds.includes(collection.id))) &&
      (!q.audience?.length || q.audience.includes(p.gender)) &&
      (!hits || hits.has(p.id)),
  );
  const cards = scoped.map((p) => card(p, primaryVariant(p), rates.current, settings, now));

  const min = q.minPrice !== undefined ? rupees(q.minPrice) : null;
  const max = q.maxPrice !== undefined ? rupees(q.maxPrice) : null;
  const byId = new Map(scoped.map((p) => [p.id, p]));
  const filtered = cards.filter((c) => {
    const p = byId.get(c.id)!;
    return (
      (!q.metal?.length || q.metal.includes(c.metal)) &&
      (!q.purity?.length || p.variants.some((v) => q.purity!.includes(v.purity))) &&
      (!q.stone?.length || c.stoneKinds.some((s) => q.stone!.includes(s))) &&
      (!q.gender?.length || q.gender.includes(p.gender)) &&
      (!q.occasion?.length || p.occasions.some((o) => q.occasion!.includes(o))) &&
      (min === null || c.price >= min) &&
      (max === null || c.price <= max) &&
      (!q.inStock || c.inStock)
    );
  });

  const order: Record<CatalogQuery["sort"], (a: ProductCard, b: ProductCard) => number> = {
    popular: (a, b) => byId.get(b.id)!.popularity - byId.get(a.id)!.popularity,
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    newest: (a, b) => Date.parse(byId.get(b.id)!.createdAt) - Date.parse(byId.get(a.id)!.createdAt),
    "weight-desc": (a, b) => b.netWeight - a.netWeight,
  };
  // With a search query and default sort, keep relevance order.
  if (!(hits && q.sort === "popular")) filtered.sort(order[q.sort]);
  else {
    const rank = [...hits];
    filtered.sort((a, b) => rank.indexOf(a.id) - rank.indexOf(b.id));
  }

  const start = (q.page - 1) * q.pageSize;
  const prices = cards.map((c) => c.price);
  return {
    items: filtered.slice(start, start + q.pageSize),
    total: filtered.length,
    page: q.page,
    pageSize: q.pageSize,
    facets: {
      category: count(
        cards.map((c) => cats.find((x) => x.id === c.categoryId)?.slug ?? c.categoryId),
      ),
      metal: count(cards.map((c) => c.metal)),
      purity: count(scoped.flatMap((p) => [...new Set(p.variants.map((v) => v.purity))])),
      stone: count(cards.flatMap((c) => c.stoneKinds)),
      gender: count(scoped.map((p) => p.gender)),
      occasion: count(scoped.flatMap((p) => p.occasions)),
      price: {
        min: (prices.length ? Math.min(...prices) : 0) as Paise,
        max: (prices.length ? Math.max(...prices) : 0) as Paise,
      },
    },
    rates: { id: rates.current.id, at: rates.current.at },
  };
}

export interface ProductDetail {
  product: Product;
  category: Category;
  collections: Collection[];
  related: ProductCard[];
}

export async function getProduct(ctx: Ctx, slug: string): Promise<Result<ProductDetail>> {
  const product = await ctx.repos.catalog.productBySlug(slug);
  if (!product || !product.active) return err({ code: "NOT_FOUND", entity: "product", id: slug });
  const [cats, cols, all, rates, settings] = await Promise.all([
    ctx.repos.catalog.categories(),
    ctx.repos.catalog.collections(),
    ctx.repos.catalog.products(),
    currentRates(ctx),
    getSettings(ctx),
  ]);
  const category = cats.find((c) => c.id === product.categoryId);
  if (!category) return err({ code: "NOT_FOUND", entity: "category", id: product.categoryId });
  const now = ctx.clock.now();
  const score = (p: Product) =>
    (p.categoryId === product.categoryId ? 2 : 0) +
    p.collectionIds.filter((c) => product.collectionIds.includes(c)).length;
  const related = all
    .filter((p) => p.active && p.id !== product.id && score(p) > 0)
    .sort((a, b) => score(b) - score(a) || b.popularity - a.popularity)
    .slice(0, 8)
    .map((p) => card(p, primaryVariant(p), rates.current, settings, now));
  return ok({
    product,
    category,
    collections: cols.filter((c) => product.collectionIds.includes(c.id)),
    related,
  });
}

export async function taxonomy(ctx: Ctx) {
  const [categories, collections] = await Promise.all([
    ctx.repos.catalog.categories(),
    ctx.repos.catalog.collections(),
  ]);
  return { categories: categories.sort((a, b) => a.order - b.order), collections };
}
