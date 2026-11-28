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
import type { MakingRule, ModelRecipe, Occasion, ProductImage, Stone } from "@/core/domain/catalog";
import type { RateBoard } from "@/core/domain/metal";
import type { StoreSettings } from "@/core/domain/settings";
import type { OtpChallenge, User } from "@/core/domain/identity";
import type { Order } from "@/core/domain/order";
import type { Enrolment, LedgerEntry, SchemePlan } from "@/core/domain/scheme";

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
    categoryId: varchar("category_id", { length: 64 })
      .notNull()
      .references(() => categories.id),
    gender: varchar("gender", { length: 16 }).notNull(),
    occasions: json("occasions").$type<Occasion[]>().notNull(),
    making: json("making").$type<MakingRule>().notNull(),
    otherCharges: bigint("other_charges_paise", { mode: "number" }).notNull(),
    model: json("model").$type<ModelRecipe>().notNull(),
    images: json("images").$type<ProductImage[]>(),
    popularity: int("popularity").notNull(),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 }).notNull(),
    active: boolean("active").notNull(),
  },
  (t) => [index("products_category_idx").on(t.categoryId)],
);

export const productCollections = mysqlTable(
  "product_collections",
  {
    productId: varchar("product_id", { length: 64 })
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    collectionId: varchar("collection_id", { length: 64 })
      .notNull()
      .references(() => collections.id),
    position: int("position").notNull(),
  },
  (t) => [primaryKey({ columns: [t.productId, t.collectionId] })],
);

export const variants = mysqlTable(
  "variants",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    productId: varchar("product_id", { length: 64 })
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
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

// ── identity, orders, schemes (M2–M5) ─────────────────────────────────────────
// These aggregates are stored as a JSON document plus indexed projection columns. The document
// is the source of truth and round-trips exactly; the columns exist for lookups, uniqueness
// and reporting (and are always written together, in one statement).

export const users = mysqlTable(
  "users",
  {
    id: varchar("id", { length: 40 }).primaryKey(),
    phone: varchar("phone", { length: 10 }).notNull().unique(),
    role: varchar("role", { length: 12 }).notNull(),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 }).notNull(),
    doc: json("doc").$type<User>().notNull(),
  },
  (t) => [index("users_role_idx").on(t.role)],
);

export const sessions = mysqlTable(
  "sessions",
  {
    tokenHash: varchar("token_hash", { length: 64 }).primaryKey(),
    userId: varchar("user_id", { length: 40 }).notNull(),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 }).notNull(),
    expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }).notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const otpChallenges = mysqlTable("otp_challenges", {
  phone: varchar("phone", { length: 10 }).primaryKey(),
  doc: json("doc").$type<OtpChallenge>().notNull(),
});

export const orders = mysqlTable(
  "orders",
  {
    id: varchar("id", { length: 40 }).primaryKey(),
    number: varchar("number", { length: 24 }).notNull().unique(),
    idempotencyKey: varchar("idempotency_key", { length: 64 }).notNull().unique(),
    userId: varchar("user_id", { length: 40 }),
    status: varchar("status", { length: 20 }).notNull(),
    total: bigint("total_paise", { mode: "number" }).notNull(),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 }).notNull(),
    doc: json("doc").$type<Order>().notNull(),
  },
  (t) => [
    index("orders_user_idx").on(t.userId),
    index("orders_created_idx").on(t.createdAt),
    index("orders_status_idx").on(t.status),
  ],
);

export const schemePlans = mysqlTable("scheme_plans", {
  id: varchar("id", { length: 40 }).primaryKey(),
  doc: json("doc").$type<SchemePlan>().notNull(),
});

export const schemeEnrolments = mysqlTable(
  "scheme_enrolments",
  {
    id: varchar("id", { length: 40 }).primaryKey(),
    number: varchar("number", { length: 24 }).notNull().unique(),
    userId: varchar("user_id", { length: 40 }).notNull(),
    planId: varchar("plan_id", { length: 40 }).notNull(),
    status: varchar("status", { length: 16 }).notNull(),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 }).notNull(),
    doc: json("doc").$type<Enrolment>().notNull(),
  },
  (t) => [index("enrolments_user_idx").on(t.userId)],
);

/** Append-only: the adapter only ever INSERTs (duplicate ids are ignored). */
export const schemeLedger = mysqlTable(
  "scheme_ledger",
  {
    id: varchar("id", { length: 48 }).primaryKey(),
    enrolmentId: varchar("enrolment_id", { length: 40 }).notNull(),
    at: datetime("at", { mode: "date", fsp: 3 }).notNull(),
    kind: varchar("kind", { length: 16 }).notNull(),
    doc: json("doc").$type<LedgerEntry>().notNull(),
  },
  (t) => [index("ledger_enrolment_idx").on(t.enrolmentId, t.at)],
);

export const auditLog = mysqlTable(
  "audit_log",
  {
    id: varchar("id", { length: 40 }).primaryKey(),
    at: datetime("at", { mode: "date", fsp: 3 }).notNull(),
    actorId: varchar("actor_id", { length: 40 }).notNull(),
    action: varchar("action", { length: 48 }).notNull(),
    subject: varchar("subject", { length: 80 }).notNull(),
    detail: text("detail"),
  },
  (t) => [index("audit_at_idx").on(t.at)],
);

export const counters = mysqlTable("counters", {
  name: varchar("name", { length: 40 }).primaryKey(),
  value: bigint("value", { mode: "number" }).notNull(),
});
