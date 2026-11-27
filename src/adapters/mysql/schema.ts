/**
 * MySQL schema (Drizzle). Normalised where it pays (variants, collections), JSON where the
 * value is an immutable value object owned by its row (making rule, stones, 3D recipe).
 * Money is BIGINT paise, weight INT milligrams (ADR-0002).
 */
import {
  bigint,
  boolean,
  datetime,
  index,
  int,
  json,
  mysqlTable,
  primaryKey,
  text,
  varchar,
} from "drizzle-orm/mysql-core";
import type { MakingRule, ModelRecipe, Occasion, Stone } from "@/core/domain/catalog";
import type { RateBoard } from "@/core/domain/metal";
import type { StoreSettings } from "@/core/domain/settings";

export const categories = mysqlTable("categories", {
  id: varchar("id", { length: 64 }).primaryKey(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 80 }).notNull(),
  title: varchar("title", { length: 80 }).notNull(),
  blurb: varchar("blurb", { length: 255 }).notNull(),
  hsn: varchar("hsn", { length: 8 }).notNull(),
  order: int("sort_order").notNull(),
});

export const collections = mysqlTable("collections", {
  id: varchar("id", { length: 64 }).primaryKey(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 80 }).notNull(),
  blurb: varchar("blurb", { length: 255 }).notNull(),
});

export const products = mysqlTable(
  "products",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    slug: varchar("slug", { length: 80 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    tagline: varchar("tagline", { length: 255 }).notNull(),
    story: text("story").notNull(),
    craft: text("craft"),
    categoryId: varchar("category_id", { length: 64 }).notNull().references(() => categories.id),
    gender: varchar("gender", { length: 16 }).notNull(),
    occasions: json("occasions").$type<Occasion[]>().notNull(),
    making: json("making").$type<MakingRule>().notNull(),
    otherCharges: bigint("other_charges_paise", { mode: "number" }).notNull(),
    model: json("model").$type<ModelRecipe>().notNull(),
    popularity: int("popularity").notNull(),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 }).notNull(),
    active: boolean("active").notNull(),
  },
  (t) => [index("products_category_idx").on(t.categoryId)],
);

export const productCollections = mysqlTable(
  "product_collections",
  {
    productId: varchar("product_id", { length: 64 }).notNull().references(() => products.id, { onDelete: "cascade" }),
    collectionId: varchar("collection_id", { length: 64 }).notNull().references(() => collections.id),
    position: int("position").notNull(),
  },
  (t) => [primaryKey({ columns: [t.productId, t.collectionId] })],
);

export const variants = mysqlTable(
  "variants",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    productId: varchar("product_id", { length: 64 }).notNull().references(() => products.id, { onDelete: "cascade" }),
    position: int("position").notNull(),
    sku: varchar("sku", { length: 64 }).notNull().unique(),
    purity: varchar("purity", { length: 8 }).notNull(),
    colour: varchar("colour", { length: 8 }),
    size: varchar("size", { length: 16 }),
    grossMg: int("gross_mg").notNull(),
    netMg: int("net_mg").notNull(),
    stones: json("stones").$type<Stone[]>().notNull(),
    stock: int("stock").notNull(),
    madeToOrder: boolean("made_to_order").notNull(),
    huid: varchar("huid", { length: 6 }),
  },
  (t) => [index("variants_product_idx").on(t.productId)],
);

export const rateBoards = mysqlTable(
  "rate_boards",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    at: datetime("at", { mode: "date", fsp: 3 }).notNull(),
    source: varchar("source", { length: 16 }).notNull(),
    board: json("board").$type<RateBoard>().notNull(),
  },
  (t) => [index("rate_boards_at_idx").on(t.at)],
);

export const settings = mysqlTable("settings", {
  key: varchar("k", { length: 64 }).primaryKey(),
  value: json("v").$type<StoreSettings>().notNull(),
});
