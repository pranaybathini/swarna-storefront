/** zod schemas for every input crossing a boundary (RPC edge and use-case edge). */
import { z } from "zod";
import { PURITY_CODES } from "../domain/metal";
import { STATES } from "../domain/gst";

export const PuritySchema = z.enum(PURITY_CODES as [string, ...string[]]);
export const MetalSchema = z.enum(["gold", "silver", "platinum"]);
export const StateCodeSchema = z.enum(Object.keys(STATES) as [string, ...string[]]);
export const SortSchema = z.enum(["popular", "price-asc", "price-desc", "newest", "weight-desc"]);
export const StoneKindSchema = z.enum([
  "diamond",
  "ruby",
  "emerald",
  "sapphire",
  "pearl",
  "polki",
  "cz",
]);

export const CatalogQuerySchema = z.object({
  category: z.string().max(40).optional(),
  collection: z.string().max(40).optional(),
  metal: z.array(MetalSchema).max(3).optional(),
  purity: z.array(PuritySchema).max(8).optional(),
  stone: z.array(StoneKindSchema).max(7).optional(),
  gender: z
    .array(z.enum(["women", "men", "unisex", "kids"]))
    .max(4)
    .optional(),
  /** Scope (like category): the Men's / Women's pages. Facets are counted inside it. */
  audience: z
    .array(z.enum(["women", "men", "unisex", "kids"]))
    .max(4)
    .optional(),
  occasion: z
    .array(z.enum(["daily", "office", "wedding", "festive", "gifting", "engagement"]))
    .max(6)
    .optional(),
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

export const SlugSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
});
export const EmptySchema = z.object({}).strict();

// ── identity & account ──────────────────────────────────────────────────────
import { PAN_RE, PHONE_RE, PIN_RE } from "../domain/identity";

export const PhoneSchema = z
  .string()
  .trim()
  .regex(PHONE_RE, "enter a 10-digit Indian mobile number");
export const RequestOtpSchema = z.object({ phone: PhoneSchema });
export const VerifyOtpSchema = z.object({
  phone: PhoneSchema,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "the code has 6 digits"),
});
export const PersonaSchema = z.object({
  persona: z.enum(["shopper", "member", "staff", "manager", "owner"]),
});

export const AddressSchema = z.object({
  name: z.string().trim().min(2, "enter the recipient's name").max(80),
  phone: PhoneSchema,
  line1: z.string().trim().min(4, "enter the house and street").max(120),
  line2: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2, "enter the city").max(60),
  state: StateCodeSchema,
  pin: z.string().trim().regex(PIN_RE, "enter a 6-digit PIN code"),
});

export const PanSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(PAN_RE, "enter a valid PAN, like ABCPE1234F");
export const EmailSchema = z.email("enter a valid email").max(120);

export const KycSchema = z.object({
  fullName: z.string().trim().min(3, "enter your name as on PAN").max(80),
  dob: z.iso.date("enter your date of birth"),
  email: EmailSchema,
  pan: PanSchema,
  address: AddressSchema,
  nominee: z.object({
    name: z.string().trim().min(2, "enter the nominee's name").max(80),
    relation: z.string().trim().min(2, "enter the relationship").max(30),
  }),
});

export const ProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: EmailSchema.optional(),
  consents: z.object({ marketing: z.boolean(), reminders: z.boolean() }).optional(),
});

// ── checkout ─────────────────────────────────────────────────────────────────
export const CartLineSchema = z.object({
  productId: z.string().min(1).max(64),
  variantId: z.string().min(1).max(64),
  qty: z.number().int().min(1).max(10),
  /** The quote the visitor saw; honoured while it is still valid (ADR-0003). */
  quoteId: z.string().max(120).optional(),
});
export const PayInstrumentSchema = z.object({
  method: z.enum(["upi", "card", "netbanking"]),
  instrument: z.string().trim().min(2).max(64),
});
export const CheckoutPreviewSchema = z.object({
  lines: z.array(CartLineSchema).min(1).max(20),
  shipState: StateCodeSchema.optional(),
  enrolmentId: z.string().max(48).optional(),
});
export const PlaceOrderSchema = CheckoutPreviewSchema.extend({
  shipState: StateCodeSchema,
  contact: z.object({
    name: z.string().trim().min(2).max(80),
    phone: PhoneSchema,
    email: EmailSchema,
  }),
  shipTo: AddressSchema,
  pan: PanSchema.optional(),
  /** Client-generated per checkout attempt; retries with the same key return the same order. */
  idempotencyKey: z.string().min(16).max(64),
  /** The total the visitor agreed to; if prices moved, placement stops and shows the change. */
  expectedTotal: z.number().int().nonnegative(),
});
export const PayOrderSchema = PayInstrumentSchema.extend({ orderId: z.string().min(1).max(48) });
export const IdSchema = z.object({ id: z.string().min(1).max(64) });

// ── schemes ──────────────────────────────────────────────────────────────────
export const EnrolSchema = z.object({
  planId: z.string().min(1).max(40),
  /** Monthly amount in rupees. */
  amount: z.number().int().min(100).max(10_000_000),
  tenure: z.number().int().min(1).max(11),
  pay: PayInstrumentSchema,
});
export const InstalmentSchema = z.object({
  enrolmentId: z.string().min(1).max(48),
  amount: z.number().int().min(100).max(10_000_000),
  pay: PayInstrumentSchema,
});
export const CalcSchema = z.object({
  planId: z.string().min(1).max(40),
  amount: z.number().int().min(100).max(10_000_000),
  tenure: z.number().int().min(1).max(11),
});

// ── admin ────────────────────────────────────────────────────────────────────
export const OrderStatusSchema = z.object({
  id: z.string().min(1).max(48),
  to: z.enum(["packed", "shipped", "delivered", "cancelled"]),
  note: z.string().max(200).optional(),
});
export const PublishBoardSchema = z.object({
  /** Per-gram reference rates in rupees for 24K gold, 999 silver and 950 platinum. */
  gold: z.number().positive().max(100_000),
  silver: z.number().positive().max(10_000),
  platinum: z.number().positive().max(100_000),
  /** ISO instant; omitted = effective now. */
  effectiveAt: z.iso.datetime({ offset: true }).optional(),
});
export const RateImpactSchema = PublishBoardSchema.omit({ effectiveAt: true });
export const TimeTravelSchema = z.object({ days: z.number().int().min(-400).max(400) });
export const RevealSchema = z.object({
  userId: z.string().min(1).max(48),
  field: z.enum(["phone", "pan", "email"]),
});

const PaiseSchema = z.number().int().nonnegative();
export const PlanSchema = z.object({
  isNew: z.boolean().optional(),
  id: z
    .string()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(40),
  tagline: z.string().max(160),
  kind: z.enum(["value", "weight", "flexi"]),
  purity: PuritySchema,
  benefit: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("making-waiver") }),
    z.object({ kind: z.literal("bonus-instalment"), count: z.number().int().min(1).max(2) }),
    z.object({ kind: z.literal("bonus-percent"), rate: z.number().int().min(0).max(1000) }),
    z.object({ kind: z.literal("none") }),
  ]),
  graceDays: z.number().int().min(0).max(30),
  maxLate: z.number().int().min(0).max(11),
  redeemWindowDays: z.number().int().min(7).max(90),
  earlyClosureAfter: z.number().int().min(1).max(11),
  tenures: z.array(z.number().int().min(1).max(11)).min(1).max(11),
  minInstalment: PaiseSchema,
  maxInstalment: PaiseSchema,
  step: PaiseSchema.min(100),
  fixedInstalment: z.boolean(),
  active: z.boolean(),
});
export const SettingsInputSchema = z.object({
  quoteTtlMinutes: z.number().int().min(5).max(120).optional(),
  returnWindowDays: z.number().int().min(0).max(60).optional(),
  gstPolicy: z.enum(["composite", "itemised"]).optional(),
});

// ── operations ───────────────────────────────────────────────────────────────
const MakingRuleSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("percent"), rate: z.number().int().min(0).max(5000) }),
  z.object({ kind: z.literal("perGram"), rate: z.number().int().min(0).max(10_000_000) }),
  z.object({ kind: z.literal("flat"), amount: PaiseSchema.max(100_000_000) }),
  z.object({
    kind: z.literal("tiered"),
    tiers: z
      .array(
        z.object({
          uptoMg: z.number().int().positive().nullable(),
          rate: z.number().int().min(0).max(5000),
        }),
      )
      .min(1)
      .max(6),
  }),
]);
const StoneSchema = z.object({
  kind: StoneKindSchema,
  count: z.number().int().min(1).max(500),
  weight: z.number().int().min(0).max(100_000),
  value: PaiseSchema.max(10_000_000_000),
  grade: z.string().max(40).optional(),
  labGrown: z.boolean().optional(),
  certificate: z
    .object({ lab: z.enum(["IGI", "GIA", "SGL"]), number: z.string().min(3).max(32) })
    .optional(),
});
/** Uploaded photographs: data URLs (demo) or https URLs, each at most ~1.5 MB. */
const ImageSchema = z.object({
  src: z
    .string()
    .max(2_000_000)
    .refine(
      (s) =>
        /^data:image\/(webp|jpeg|png);base64,/.test(s) ||
        /^https:\/\//.test(s) ||
        /^\/(renders|photos)\//.test(s),
      "images must be uploaded photos",
    ),
  alt: z.string().trim().min(3, "describe the photo for screen readers").max(160),
  credit: z.string().trim().max(120).optional(),
});
export const ProductInputSchema = z.object({
  id: z.string().max(64).optional(),
  slug: z
    .string()
    .min(3)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "lowercase letters, numbers and hyphens"),
  name: z.string().trim().min(3, "name the piece").max(120),
  tagline: z.string().trim().min(3, "add a one-line description").max(255),
  story: z.string().trim().max(4000),
  craft: z.string().trim().max(2000).optional(),
  categoryId: z.string().min(1, "choose a category").max(64),
  collectionIds: z.array(z.string().max(64)).max(6),
  gender: z.enum(["women", "men", "unisex", "kids"]),
  occasions: z
    .array(z.enum(["daily", "office", "wedding", "festive", "gifting", "engagement"]))
    .max(6),
  making: MakingRuleSchema,
  otherCharges: PaiseSchema.max(10_000_000),
  model: z.object({
    kind: z.string().min(2).max(20),
    gem: z.string().max(9).optional(),
    accent: z.string().max(9).optional(),
    params: z.record(z.string(), z.number()).optional(),
  }),
  images: z.array(ImageSchema).max(6).optional(),
  active: z.boolean(),
  variants: z
    .array(
      z.object({
        id: z.string().max(64).optional(),
        sku: z.string().trim().min(3, "add a SKU").max(64),
        purity: PuritySchema,
        colour: z.enum(["yellow", "rose", "white"]).optional(),
        size: z.string().max(16).optional(),
        grossWeight: z.number().int().min(10, "gross weight is required").max(2_000_000),
        netWeight: z.number().int().min(10, "net weight is required").max(2_000_000),
        stones: z.array(StoneSchema).max(12),
        stock: z.number().int().min(0).max(9999),
        madeToOrder: z.boolean(),
        huid: z
          .string()
          .regex(/^[A-Z0-9]{6}$/, "HUID is 6 letters or digits")
          .optional(),
      }),
    )
    .min(1, "add at least one variant")
    .max(12),
});
export const AdjustStockSchema = z.object({
  productId: z.string().min(1).max(64),
  variantId: z.string().min(1).max(64),
  stock: z.number().int().min(0).max(9999),
  reason: z.string().trim().min(3, "say why").max(120),
});
export const ReturnSchema = z.object({
  id: z.string().min(1).max(48),
  kind: z.enum(["return", "exchange"]),
  reason: z.string().trim().min(5, "tell us a little about why").max(400),
});
export const ResolveReturnSchema = z.object({
  id: z.string().min(1).max(48),
  approve: z.boolean(),
  note: z.string().trim().max(200).optional(),
});
export const ReportsSchema = z.object({ days: z.number().int().min(7).max(365).default(30) });
