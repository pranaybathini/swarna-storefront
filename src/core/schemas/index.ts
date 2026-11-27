/** zod schemas for every input crossing a boundary (RPC edge and use-case edge). */
import { z } from "zod";
import { PURITY_CODES } from "../domain/metal";
import { STATES } from "../domain/gst";

export const PuritySchema = z.enum(PURITY_CODES as [string, ...string[]]);
export const MetalSchema = z.enum(["gold", "silver", "platinum"]);
export const StateCodeSchema = z.enum(Object.keys(STATES) as [string, ...string[]]);
export const SortSchema = z.enum(["popular", "price-asc", "price-desc", "newest", "weight-desc"]);
export const StoneKindSchema = z.enum(["diamond", "ruby", "emerald", "sapphire", "pearl", "polki", "cz"]);

export const CatalogQuerySchema = z.object({
  category: z.string().max(40).optional(),
  collection: z.string().max(40).optional(),
  metal: z.array(MetalSchema).max(3).optional(),
  purity: z.array(PuritySchema).max(8).optional(),
  stone: z.array(StoneKindSchema).max(7).optional(),
  gender: z.array(z.enum(["women", "men", "unisex", "kids"])).max(4).optional(),
  occasion: z.array(z.enum(["daily", "office", "wedding", "festive", "gifting", "engagement"])).max(6).optional(),
  /** Rupees (not paise) — this is user-facing filter input. */
  minPrice: z.number().int().nonnegative().optional(),
  maxPrice: z.number().int().positive().optional(),
  inStock: z.boolean().optional(),
  q: z.string().trim().max(80).optional(),
  sort: SortSchema.default("popular"),
  page: z.number().int().min(1).max(500).default(1),
  pageSize: z.number().int().min(1).max(48).default(24),
});
export type CatalogQuery = z.output<typeof CatalogQuerySchema>;
export type CatalogQueryInput = z.input<typeof CatalogQuerySchema>;

export const RangeSchema = z.enum(["1D", "1W", "1M", "1Y", "5Y"]);
export type Range = z.output<typeof RangeSchema>;
export const RateHistorySchema = z.object({ purity: PuritySchema, range: RangeSchema });

export const QuoteRequestSchema = z.object({
  productId: z.string().min(1).max(64),
  variantId: z.string().min(1).max(64),
  qty: z.number().int().min(1).max(10).default(1),
  shipState: StateCodeSchema.optional(),
});

export const SlugSchema = z.object({ slug: z.string().min(1).max(80).regex(/^[a-z0-9-]+$/) });
export const EmptySchema = z.object({}).strict();
