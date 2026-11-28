import type { Purity, GoldColour } from "./metal";
import type { BasisPoints, CentiCarats, Milligrams, Paise, PaisePerGram } from "./units";

export type Hsn = "7113" | "7118" | "7108";

export interface Category {
  id: string;
  slug: string;
  name: string;
  /** Plural, for headings: "Rings". */
  title: string;
  blurb: string;
  hsn: Hsn;
  order: number;
}

export interface Collection {
  id: string;
  slug: string;
  name: string;
  blurb: string;
}

export type Gender = "women" | "men" | "unisex" | "kids";
export type Occasion = "daily" | "office" | "wedding" | "festive" | "gifting" | "engagement";

/** How making charges are computed (PRD C2). */
export type MakingRule =
  | { kind: "percent"; rate: BasisPoints }
  | { kind: "perGram"; rate: PaisePerGram }
  | { kind: "flat"; amount: Paise }
  | { kind: "tiered"; tiers: { uptoMg: Milligrams | null; rate: BasisPoints }[] };

export type StoneKind = "diamond" | "ruby" | "emerald" | "sapphire" | "pearl" | "polki" | "cz";

export interface Stone {
  kind: StoneKind;
  count: number;
  weight: CentiCarats;
  /** Total value of all stones of this line. */
  value: Paise;
  grade?: string;
  labGrown?: boolean;
  certificate?: { lab: "IGI" | "GIA" | "SGL"; number: string };
}

export interface Variant {
  id: string;
  sku: string;
  purity: Purity;
  colour?: GoldColour;
  size?: string;
  grossWeight: Milligrams;
  netWeight: Milligrams;
  stones: Stone[];
  stock: number;
  madeToOrder: boolean;
  /** Sample HUID of the piece in stock (OJS-C1). Absent for silver/platinum or made-to-order. */
  huid?: string;
}

/** Recipe for the procedural 3D render (see src/features/viewer). Pure data. */
export type ModelKind =
  | "solitaire"
  | "band"
  | "halo"
  | "bangle"
  | "kada"
  | "chain"
  | "pendant"
  | "stud"
  | "jhumka"
  | "hoop"
  | "necklace"
  | "mangalsutra"
  | "nosepin"
  | "coin"
  | "bar"
  | "anklet"
  | "bracelet";

export interface ModelRecipe {
  kind: ModelKind;
  /** Main stone colour as a hex string, if any. */
  gem?: string;
  accent?: string;
  /** Free-form numeric knobs the renderer understands (thickness, count…). */
  params?: Record<string, number>;
}

export interface ProductImage {
  src: string;
  alt: string;
  /** Photographer and source, shown under stock photos. */
  credit?: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  story: string;
  categoryId: string;
  collectionIds: string[];
  gender: Gender;
  occasions: Occasion[];
  making: MakingRule;
  /** Certification / hallmarking and similar per-piece charges. */
  otherCharges: Paise;
  model: ModelRecipe;
  variants: Variant[];
  craft?: string;
  /** Staff-uploaded photographs (data URLs in the demo, URLs on a server). The 3D render is always available. */
  images?: ProductImage[];
  popularity: number;
  createdAt: string;
  active: boolean;
}

export const primaryVariant = (p: Product): Variant => {
  const v = p.variants.find((x) => x.stock > 0) ?? p.variants[0];
  if (!v) throw new Error(`product ${p.id} has no variants`);
  return v;
};

export const stoneWeight = (v: Variant): CentiCarats =>
  v.stones.reduce((s, x) => s + x.weight, 0) as CentiCarats;
