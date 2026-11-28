/**
 * Seed catalogue for the fictional Swarna store. Weights, stones and making charges are
 * realistic for the Indian market; names and designs are original.
 *
 * Used by: the browser adapter (first-visit seeding), `npm run db:seed` (MySQL), SSR in
 * browser mode, and tests.
 */
import type {
  Category,
  Collection,
  Gender,
  MakingRule,
  ModelRecipe,
  Occasion,
  Product,
  Stone,
  Variant,
} from "@/core/domain/catalog";
import type { GoldColour, Purity } from "@/core/domain/metal";
import { PURITIES } from "@/core/domain/metal";
import { cct, grams, paise, percent, perGram, rupees } from "@/core/domain/units";

export const categories: Category[] = [
  {
    id: "rings",
    slug: "rings",
    name: "Ring",
    title: "Rings",
    blurb: "Solitaires, bands and cocktail rings.",
    hsn: "7113",
    order: 1,
  },
  {
    id: "earrings",
    slug: "earrings",
    name: "Earring",
    title: "Earrings",
    blurb: "Studs, hoops and jhumkas.",
    hsn: "7113",
    order: 2,
  },
  {
    id: "necklaces",
    slug: "necklaces",
    name: "Necklace",
    title: "Necklaces",
    blurb: "Chokers, haars and fine lines.",
    hsn: "7113",
    order: 3,
  },
  {
    id: "pendants",
    slug: "pendants",
    name: "Pendant",
    title: "Pendants",
    blurb: "Small pieces, worn close.",
    hsn: "7113",
    order: 4,
  },
  {
    id: "chains",
    slug: "chains",
    name: "Chain",
    title: "Chains",
    blurb: "Rope, box and curb chains.",
    hsn: "7113",
    order: 5,
  },
  {
    id: "bangles",
    slug: "bangles",
    name: "Bangle",
    title: "Bangles",
    blurb: "Plain, carved and diamond-set.",
    hsn: "7113",
    order: 6,
  },
  {
    id: "bracelets",
    slug: "bracelets",
    name: "Bracelet",
    title: "Bracelets",
    blurb: "Tennis lines and links.",
    hsn: "7113",
    order: 7,
  },
  {
    id: "mangalsutra",
    slug: "mangalsutra",
    name: "Mangalsutra",
    title: "Mangalsutra",
    blurb: "Black beads and gold, for every day after.",
    hsn: "7113",
    order: 8,
  },
  {
    id: "nose-pins",
    slug: "nose-pins",
    name: "Nose pin",
    title: "Nose pins",
    blurb: "The smallest statement.",
    hsn: "7113",
    order: 9,
  },
  {
    id: "anklets",
    slug: "anklets",
    name: "Anklet",
    title: "Anklets",
    blurb: "Payal with a soft ring.",
    hsn: "7113",
    order: 10,
  },
  {
    id: "coins",
    slug: "coins",
    name: "Coin",
    title: "Coins",
    blurb: "24K and silver coins for gifting and festivals.",
    hsn: "7118",
    order: 11,
  },
];

export const collections: Collection[] = [
  {
    id: "aangan",
    slug: "aangan",
    name: "Aangan",
    blurb: "Everyday heritage — the jewellery of the courtyard.",
  },
  {
    id: "rekha",
    slug: "rekha",
    name: "Rekha",
    blurb: "One clean line. Modern pieces for the office and after.",
  },
  {
    id: "utsav",
    slug: "utsav",
    name: "Utsav",
    blurb: "Festive and wedding pieces built to be handed down.",
  },
  { id: "taara", slug: "taara", name: "Taara", blurb: "Certified diamonds in quiet settings." },
];

// ── builders ────────────────────────────────────────────────────────────────

/** Deterministic, format-valid looking HUID (6 alphanumerics) from a string. */
function huid(seed: string): string {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += A[h % A.length];
    h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0;
  }
  return out;
}

interface VSpec {
  purity: Purity;
  colour?: GoldColour;
  size?: string;
  net: number; // grams
  stoneG?: number; // grams of stones in gross
  stock?: number;
  mto?: boolean;
}

interface PSpec {
  slug: string;
  name: string;
  tagline: string;
  story: string;
  craft?: string;
  category: string;
  collections?: string[];
  gender?: Gender;
  occasions: Occasion[];
  making: MakingRule;
  stones?: Stone[];
  model: ModelRecipe;
  variants: VSpec[];
  popularity: number;
  /** Days before 2026-11-27 the design was added. */
  age: number;
}

const BASE = Date.parse("2026-11-27T04:30:00Z");

function product(s: PSpec): Product {
  const variants: Variant[] = s.variants.map((v, i) => {
    const metal = PURITIES[v.purity].metal;
    const stock = v.stock ?? (v.mto ? 0 : 3);
    const id = `${s.slug}-${i + 1}`;
    return {
      id,
      sku: `SW-${s.category.slice(0, 3).toUpperCase()}-${s.slug
        .split("-")
        .map((w) => w[0])
        .join("")
        .toUpperCase()}-${v.purity}${v.colour ? v.colour[0]!.toUpperCase() : ""}${v.size ? `-${v.size}` : ""}`,
      purity: v.purity,
      ...(v.colour ? { colour: v.colour } : {}),
      ...(v.size ? { size: v.size } : {}),
      netWeight: grams(v.net),
      grossWeight: grams(v.net + (v.stoneG ?? 0)),
      stones: s.stones ?? [],
      stock,
      madeToOrder: v.mto ?? false,
      ...(metal === "gold" && stock > 0 ? { huid: huid(id) } : {}),
    };
  });
  const isGold = s.variants.some((v) => PURITIES[v.purity].metal === "gold");
  return {
    id: s.slug,
    slug: s.slug,
    name: s.name,
    tagline: s.tagline,
    story: s.story,
    ...(s.craft ? { craft: s.craft } : {}),
    categoryId: s.category,
    collectionIds: s.collections ?? [],
    gender: s.gender ?? "women",
    occasions: s.occasions,
    making: s.making,
    // BIS hallmarking charge per gold article.
    otherCharges: isGold ? rupees(45) : paise(0),
    model: s.model,
    variants,
    popularity: s.popularity,
    createdAt: new Date(BASE - s.age * 86_400_000).toISOString(),
    active: true,
  };
}

const pct = (n: number): MakingRule => ({ kind: "percent", rate: percent(n) });
const sizes = (
  spec: Omit<VSpec, "size" | "net">,
  base: number,
  list: string[],
  step = 0.12,
): VSpec[] =>
  list.map((size, i) => ({
    ...spec,
    size,
    net: +(base + (i - Math.floor(list.length / 2)) * step).toFixed(3),
  }));
const colours = (purity: Purity, net: number, extra: Partial<VSpec> = {}): VSpec[] =>
  (["yellow", "rose", "white"] as const).map((colour) => ({ purity, colour, net, ...extra }));

const diamond = (ct: number, value: number, count = 1, cert?: string): Stone => ({
  kind: "diamond",
  count,
  weight: cct(Math.round(ct * 100)),
  value: rupees(value),
  grade: count === 1 ? "G · VS1 · Excellent" : "GH · VS-SI",
  ...(cert ? { certificate: { lab: "IGI" as const, number: cert } } : {}),
});
const gem = (kind: Stone["kind"], ct: number, value: number, count = 1): Stone => ({
  kind,
  count,
  weight: cct(Math.round(ct * 100)),
  value: rupees(value),
});

// ── designs ─────────────────────────────────────────────────────────────────

export const products: Product[] = [
  // Rings
  product({
    slug: "taara-solitaire-ring",
    name: "Taara solitaire ring",
    category: "rings",
    collections: ["taara"],
    tagline: "A single certified diamond on a knife-edge band.",
    story:
      "Six slim prongs hold a 0.30 ct round brilliant high enough to catch light from every side, on a knife-edge band that sits flush with a wedding ring.",
    craft: "Prongs are hand-finished under magnification so they grip the stone without hiding it.",
    occasions: ["engagement", "gifting"],
    making: pct(18),
    stones: [diamond(0.3, 62_000, 1, "LG612345678")],
    model: { kind: "solitaire", gem: "#ffffff", params: { stone: 0.3 } },
    variants: (["yellow", "rose", "white"] as const).flatMap((colour) =>
      sizes({ purity: "18K", colour, stoneG: 0.06 }, 2.8, ["10", "12", "14"], 0.1),
    ),
    popularity: 98,
    age: 120,
  }),
  product({
    slug: "rekha-stacking-band",
    name: "Rekha stacking band",
    category: "rings",
    collections: ["rekha"],
    gender: "unisex",
    tagline: "A 2 mm band with a satin centre line.",
    story:
      "Made to be worn in threes. The satin line down the middle softens scratches so the band looks better with years of wear.",
    occasions: ["daily", "office"],
    making: pct(10),
    model: { kind: "band", params: { width: 0.2, thickness: 0.16 } },
    variants: sizes({ purity: "22K" }, 3.1, ["10", "12", "14", "16"], 0.15),
    popularity: 81,
    age: 30,
  }),
  product({
    slug: "kamal-ruby-cocktail-ring",
    name: "Kamal ruby cocktail ring",
    category: "rings",
    collections: ["utsav"],
    tagline: "A lotus of gold petals around an oval ruby.",
    story:
      "Eight hand-raised petals open around a 1.2 ct oval ruby. Heavy enough to feel, light enough for a full evening.",
    craft: "Each petal is cut from sheet, domed on a wooden doming block and soldered by hand.",
    occasions: ["festive", "wedding"],
    making: pct(14),
    stones: [gem("ruby", 1.2, 8_500)],
    model: { kind: "halo", gem: "#9b1b30", accent: "#9b1b30", params: { petals: 8 } },
    variants: sizes({ purity: "22K", stoneG: 0.24 }, 6.4, ["12", "14", "16"], 0.2),
    popularity: 64,
    age: 200,
  }),
  product({
    slug: "aangan-signet-ring",
    name: "Aangan signet ring",
    category: "rings",
    collections: ["aangan"],
    gender: "men",
    tagline: "A flat-top signet with a jaali-engraved face.",
    story:
      "The face carries the octagonal jaali lattice from old courtyard windows. Solid, with a comfort-fit inside.",
    occasions: ["daily", "gifting"],
    making: pct(9),
    model: { kind: "band", params: { width: 0.42, thickness: 0.24, signet: 1 } },
    variants: sizes({ purity: "22K" }, 9.8, ["18", "20", "22"], 0.3),
    popularity: 52,
    age: 20,
  }),
  product({
    slug: "taara-halo-ring",
    name: "Taara halo ring",
    category: "rings",
    collections: ["taara"],
    tagline: "A centre diamond ringed by eighteen small ones.",
    story:
      "A 0.25 ct centre framed by a halo of melee diamonds — 0.45 ct in total, so the ring reads larger than its weight.",
    occasions: ["engagement"],
    making: pct(20),
    stones: [diamond(0.45, 48_000, 19, "LG612349901")],
    model: { kind: "halo", gem: "#ffffff", accent: "#ffffff", params: { petals: 18 } },
    variants: colours("18K", 3.4, { stoneG: 0.09 }),
    popularity: 77,
    age: 90,
  }),
  product({
    slug: "platinum-couple-bands",
    name: "Platinum couple band",
    category: "rings",
    collections: ["rekha"],
    gender: "unisex",
    tagline: "Platinum 950, polished inside and out.",
    story:
      "A 4 mm court-profile band in platinum 950. Platinum does not wear away; it moves, so the band keeps its weight for life.",
    occasions: ["engagement", "gifting"],
    making: pct(18),
    model: { kind: "band", params: { width: 0.4, thickness: 0.18 } },
    variants: sizes({ purity: "PT950" }, 5.2, ["12", "16", "20"], 0.35),
    popularity: 60,
    age: 15,
  }),

  // Earrings
  product({
    slug: "utsav-temple-jhumkas",
    name: "Utsav temple jhumkas",
    category: "earrings",
    collections: ["utsav"],
    tagline: "Bell jhumkas with ruby drops and pearl fringe.",
    story:
      "Inspired by the temple jewellery of the south: a domed bell with Lakshmi motifs, ruby drops and a fringe of seed pearls.",
    craft: "Repoussé — the motif is pushed out from behind, then chased from the front.",
    occasions: ["wedding", "festive"],
    making: pct(16),
    stones: [gem("ruby", 1.6, 2_000, 4), gem("pearl", 4, 1_200, 24)],
    model: { kind: "jhumka", gem: "#9b1b30", accent: "#f3ece0" },
    variants: [{ purity: "22K", net: 14.2, stoneG: 1.1 }],
    popularity: 92,
    age: 160,
  }),
  product({
    slug: "taara-diamond-studs",
    name: "Taara diamond studs",
    category: "earrings",
    collections: ["taara"],
    tagline: "0.40 ct the pair, in four-prong baskets.",
    story:
      "Two matched round brilliants, 0.20 ct each, in basket settings that sit close to the ear. Screw-backs for peace of mind.",
    occasions: ["daily", "office", "gifting"],
    making: pct(16),
    stones: [diamond(0.4, 52_000, 2, "LG612377120")],
    model: { kind: "stud", gem: "#ffffff" },
    variants: colours("18K", 1.6, { stoneG: 0.08 }),
    popularity: 95,
    age: 300,
  }),
  product({
    slug: "rekha-everyday-hoops",
    name: "Rekha everyday hoops",
    category: "earrings",
    collections: ["rekha"],
    tagline: "18 mm tube hoops with a hinged snap.",
    story: "Hollow-tube hoops that weigh almost nothing. The hinge clicks shut and stays shut.",
    occasions: ["daily", "office"],
    making: pct(11),
    model: { kind: "hoop", params: { radius: 0.9, tube: 0.09 } },
    variants: [
      { purity: "22K", net: 4.6 },
      { purity: "18K", colour: "rose", net: 4.2 },
    ],
    popularity: 88,
    age: 10,
  }),
  product({
    slug: "moti-pearl-studs",
    name: "Moti pearl studs",
    category: "earrings",
    collections: ["aangan"],
    tagline: "Freshwater pearls on a gold collet.",
    story:
      "Seven-millimetre freshwater pearls with a soft lustre, set on a small 22K collet so a little gold shows.",
    occasions: ["daily", "gifting"],
    making: pct(12),
    stones: [gem("pearl", 6, 2_400, 2)],
    model: { kind: "stud", gem: "#f3ece0", params: { pearl: 1 } },
    variants: [{ purity: "22K", net: 2.9, stoneG: 1.2 }],
    popularity: 70,
    age: 40,
  }),
  product({
    slug: "chandi-oxidised-jhumkas",
    name: "Chandi oxidised jhumkas",
    category: "earrings",
    collections: ["aangan"],
    tagline: "Sterling silver, darkened by hand.",
    story:
      "The darkening is done by hand and rubbed back on the high points, so the pattern reads clearly. Light for their size.",
    occasions: ["festive", "daily"],
    making: { kind: "perGram", rate: perGram(6_000) },
    model: { kind: "jhumka", accent: "#3b3b3b" },
    variants: [{ purity: "S925", net: 18 }],
    popularity: 66,
    age: 75,
  }),

  // Necklaces
  product({
    slug: "utsav-kundan-choker",
    name: "Utsav kundan choker",
    category: "necklaces",
    collections: ["utsav"],
    tagline: "Polki set in 22K with emerald drops.",
    story:
      "Uncut polki diamonds set in pure gold foil — the kundan technique — with carved emerald drops and a meenakari reverse in peacock blue.",
    craft: "Kundan setting: 24K gold foil is pressed around each stone by hand, no prongs.",
    occasions: ["wedding"],
    making: pct(18),
    stones: [gem("polki", 9.5, 42_000, 38), gem("emerald", 6, 6_000, 12)],
    model: { kind: "necklace", gem: "#e9e4d6", accent: "#1e6b50", params: { choker: 1 } },
    variants: [{ purity: "22K", net: 38.5, stoneG: 3.1, stock: 1 }],
    popularity: 85,
    age: 150,
  }),
  product({
    slug: "rani-haar",
    name: "Rani haar",
    category: "necklaces",
    collections: ["utsav"],
    tagline: "A long haar of hand-linked gold beads.",
    story:
      "Nearly two hundred hollow beads, each linked by hand, fall to the waist. A piece to wear once a year and keep forever.",
    occasions: ["wedding", "festive"],
    making: pct(13),
    model: { kind: "necklace", params: { long: 1 } },
    variants: [{ purity: "22K", net: 62, stock: 0, mto: true }],
    popularity: 58,
    age: 220,
  }),
  product({
    slug: "taara-line-necklace",
    name: "Taara line necklace",
    category: "necklaces",
    collections: ["taara"],
    tagline: "2.10 ct of diamonds in a single line.",
    story:
      "Forty-two round diamonds graduate gently toward the centre. Each sits in its own box setting, so the line drapes like fabric.",
    occasions: ["engagement", "wedding"],
    making: pct(16),
    stones: [diamond(2.1, 2_10_000, 42, "LG612400017")],
    model: { kind: "necklace", gem: "#ffffff", params: { line: 1 } },
    variants: [{ purity: "18K", colour: "white", net: 12.3, stoneG: 0.42, stock: 1 }],
    popularity: 73,
    age: 60,
  }),
  product({
    slug: "rekha-bar-necklace",
    name: "Rekha bar necklace",
    category: "necklaces",
    collections: ["rekha"],
    tagline: "A floating bar on a fine cable chain.",
    story: "A 30 mm brushed bar on a 1 mm cable chain. Engravable on the back.",
    occasions: ["office", "daily", "gifting"],
    making: pct(15),
    model: { kind: "pendant", params: { bar: 1 } },
    variants: [
      { purity: "18K", colour: "yellow", net: 4.2 },
      { purity: "18K", colour: "rose", net: 4.2 },
    ],
    popularity: 79,
    age: 5,
  }),

  // Pendants
  product({
    slug: "om-pendant",
    name: "Om pendant",
    category: "pendants",
    collections: ["aangan"],
    gender: "unisex",
    tagline: "A hand-pierced Om in 22K.",
    story:
      "Pierced by hand with a jeweller's saw, then polished on the edges so it catches light as it turns.",
    occasions: ["daily", "gifting"],
    making: pct(12),
    model: { kind: "pendant", params: { om: 1 } },
    variants: [{ purity: "22K", net: 3.2 }],
    popularity: 74,
    age: 400,
  }),
  product({
    slug: "panna-teardrop-pendant",
    name: "Panna teardrop pendant",
    category: "pendants",
    collections: ["taara"],
    tagline: "A Zambian emerald in a diamond halo.",
    story: "A 0.9 ct pear-cut emerald framed by a single row of diamonds. Chain sold separately.",
    occasions: ["gifting", "festive"],
    making: pct(18),
    stones: [gem("emerald", 0.9, 9_500), diamond(0.18, 6_000, 16)],
    model: { kind: "pendant", gem: "#1e6b50", accent: "#ffffff", params: { drop: 1 } },
    variants: colours("18K", 2.4, { stoneG: 0.22 }),
    popularity: 69,
    age: 33,
  }),
  product({
    slug: "akshar-initial-pendant",
    name: "Akshar initial pendant",
    category: "pendants",
    collections: ["rekha"],
    tagline: "Your initial, in 18K, made to order.",
    story: "Any letter A–Z in Latin script, or अ to ज्ञ in Devanagari. Made to order in seven days.",
    occasions: ["gifting"],
    making: { kind: "flat", amount: rupees(2_500) },
    model: { kind: "pendant", params: { initial: 1 } },
    variants: [
      { purity: "18K", colour: "yellow", net: 1.9, mto: true },
      { purity: "18K", colour: "rose", net: 1.9, mto: true },
    ],
    popularity: 63,
    age: 12,
  }),

  // Chains
  product({
    slug: "rope-chain-20",
    name: "Rope chain, 20 in",
    category: "chains",
    collections: ["aangan"],
    gender: "unisex",
    tagline: "A 2.2 mm machine rope with a lobster clasp.",
    story: "The classic twisted rope. Strong enough for a pendant, fine enough to wear alone.",
    occasions: ["daily"],
    making: pct(8),
    model: { kind: "chain", params: { link: 0.06, twist: 1 } },
    variants: [
      { purity: "22K", size: "18 in", net: 9.4 },
      { purity: "22K", size: "20 in", net: 10.5 },
      { purity: "22K", size: "22 in", net: 11.6 },
    ],
    popularity: 84,
    age: 500,
  }),
  product({
    slug: "box-chain-18",
    name: "Box chain",
    category: "chains",
    collections: ["rekha"],
    tagline: "Square links that never kink.",
    story:
      "A 1.2 mm box chain. Square links lock against each other, so it lies flat and does not tangle.",
    occasions: ["daily", "office"],
    making: pct(9),
    model: { kind: "chain", params: { link: 0.05 } },
    variants: [
      { purity: "22K", size: "16 in", net: 6.0 },
      { purity: "22K", size: "18 in", net: 6.8 },
    ],
    popularity: 71,
    age: 260,
  }),
  product({
    slug: "curb-chain-men",
    name: "Curb chain",
    category: "chains",
    collections: ["aangan"],
    gender: "men",
    tagline: "A flat curb, 5 mm, with a box clasp.",
    story: "Diamond-cut flat curb links. A box clasp with a safety catch.",
    occasions: ["daily", "gifting"],
    making: pct(7),
    model: { kind: "chain", params: { link: 0.12, curb: 1 } },
    variants: [
      { purity: "22K", size: "20 in", net: 24 },
      { purity: "22K", size: "22 in", net: 26.4 },
    ],
    popularity: 67,
    age: 180,
  }),
  product({
    slug: "silver-rope-chain",
    name: "Silver rope chain",
    category: "chains",
    gender: "unisex",
    tagline: "Sterling silver rope, rhodium-free.",
    story: "Sterling 925 with a natural finish. Polish with a soft cloth; it only gets better.",
    occasions: ["daily"],
    making: { kind: "perGram", rate: perGram(5_000) },
    model: { kind: "chain", params: { link: 0.07, twist: 1 } },
    variants: [{ purity: "S925", size: "20 in", net: 12 }],
    popularity: 55,
    age: 90,
  }),

  // Bangles
  product({
    slug: "aangan-plain-bangles",
    name: "Aangan plain bangles, pair",
    category: "bangles",
    collections: ["aangan"],
    tagline: "Two round-profile bangles. The everyday pair.",
    story:
      "The pair every grandmother wore: round profile, high polish, solid enough to keep their shape for decades.",
    occasions: ["daily", "wedding"],
    making: pct(9),
    model: { kind: "bangle", params: { pair: 1, tube: 0.07 } },
    variants: sizes({ purity: "22K" }, 24.6, ["2.4", "2.6", "2.8"], 1.2),
    popularity: 90,
    age: 600,
  }),
  product({
    slug: "utsav-carved-kada",
    name: "Utsav carved kada",
    category: "bangles",
    collections: ["utsav"],
    gender: "unisex",
    tagline: "A solid kada with hand-carved peacocks.",
    story: "A wide, solid kada with peacocks carved by hand around the outside. Screw opening.",
    craft: "Hand engraving with a graver, then the background is matted so the birds stand out.",
    occasions: ["wedding", "festive"],
    making: pct(14),
    model: { kind: "kada", params: { width: 0.35 } },
    variants: sizes({ purity: "22K" }, 32, ["2.4", "2.6", "2.8"], 1.5),
    popularity: 61,
    age: 140,
  }),
  product({
    slug: "gulabi-diamond-bangle",
    name: "Gulabi diamond bangle",
    category: "bangles",
    collections: ["taara"],
    tagline: "Rose gold with a half-eternity of diamonds.",
    story:
      "An oval bangle in 18K rose gold with diamonds set across the top half, where they are seen.",
    occasions: ["engagement", "gifting"],
    making: pct(17),
    stones: [diamond(0.6, 54_000, 22)],
    model: { kind: "bangle", gem: "#ffffff", params: { stones: 22, tube: 0.06 } },
    variants: [
      { purity: "18K", colour: "rose", size: "2.4", net: 11.2, stoneG: 0.12 },
      { purity: "18K", colour: "rose", size: "2.6", net: 11.9, stoneG: 0.12 },
    ],
    popularity: 72,
    age: 25,
  }),

  // Bracelets
  product({
    slug: "rekha-tennis-bracelet",
    name: "Rekha tennis bracelet",
    category: "bracelets",
    collections: ["rekha", "taara"],
    tagline: "2.00 ct of diamonds, edge to edge.",
    story:
      "Fifty round diamonds in four-prong settings, hinged so the bracelet moves like a chain. Double safety clasp.",
    occasions: ["engagement", "gifting"],
    making: pct(16),
    stones: [diamond(2, 1_60_000, 50, "LG612455008")],
    model: { kind: "bracelet", gem: "#ffffff", params: { tennis: 1 } },
    variants: [
      { purity: "18K", colour: "white", net: 8.8, stoneG: 0.4 },
      { purity: "18K", colour: "yellow", net: 8.8, stoneG: 0.4 },
    ],
    popularity: 76,
    age: 70,
  }),
  product({
    slug: "platinum-link-bracelet",
    name: "Platinum link bracelet",
    category: "bracelets",
    gender: "men",
    collections: ["rekha"],
    tagline: "Brushed platinum links with a fold-over clasp.",
    story:
      "Flat links in brushed platinum 950, heavy on the wrist. Platinum keeps its colour; it never needs plating.",
    occasions: ["gifting", "office"],
    making: pct(18),
    model: { kind: "bracelet", params: { links: 1 } },
    variants: [{ purity: "PT950", size: "7.5 in", net: 18.4 }],
    popularity: 57,
    age: 45,
  }),
  product({
    slug: "nazariya-kids-bracelet",
    name: "Nazariya baby bracelet",
    category: "bracelets",
    gender: "kids",
    collections: ["aangan"],
    tagline: "Black beads and gold, adjustable.",
    story:
      "The traditional nazariya for a baby's first year: black beads between gold balls, on an adjustable slider.",
    occasions: ["gifting"],
    making: pct(12),
    model: { kind: "bracelet", accent: "#111111", params: { beads: 1 } },
    variants: [{ purity: "22K", net: 3.6 }],
    popularity: 50,
    age: 100,
  }),

  // Mangalsutra
  product({
    slug: "vati-mangalsutra",
    name: "Vati mangalsutra",
    category: "mangalsutra",
    collections: ["aangan"],
    tagline: "Twin vatis on a double strand of black beads.",
    story: "The Maharashtrian form: two gold vatis on a double strand of black beads, 24 inches.",
    occasions: ["wedding", "daily"],
    making: pct(12),
    model: { kind: "mangalsutra", accent: "#111111", params: { vati: 1 } },
    variants: [{ purity: "22K", net: 11.6 }],
    popularity: 80,
    age: 365,
  }),
  product({
    slug: "taara-diamond-mangalsutra",
    name: "Taara diamond mangalsutra",
    category: "mangalsutra",
    collections: ["taara", "rekha"],
    tagline: "A short mangalsutra for every day.",
    story:
      "A single strand of black beads with a small diamond pendant, 18 inches. Made for the office as much as the wedding.",
    occasions: ["daily", "office", "wedding"],
    making: pct(16),
    stones: [diamond(0.25, 28_000, 9)],
    model: { kind: "mangalsutra", gem: "#ffffff", accent: "#111111" },
    variants: [{ purity: "18K", colour: "yellow", net: 6.2, stoneG: 0.05 }],
    popularity: 83,
    age: 8,
  }),

  // Nose pins
  product({
    slug: "taara-nose-pin",
    name: "Taara nose pin",
    category: "nose-pins",
    collections: ["taara"],
    tagline: "A 0.05 ct diamond on a screw stem.",
    story: "A single small diamond in a bezel, with a screw-back stem that stays put.",
    occasions: ["daily"],
    making: { kind: "flat", amount: rupees(1_200) },
    stones: [diamond(0.05, 6_500)],
    model: { kind: "nosepin", gem: "#ffffff" },
    variants: [
      { purity: "18K", colour: "yellow", net: 0.35, stoneG: 0.01 },
      { purity: "18K", colour: "white", net: 0.35, stoneG: 0.01 },
    ],
    popularity: 68,
    age: 50,
  }),
  product({
    slug: "phool-nose-pin",
    name: "Phool nose pin",
    category: "nose-pins",
    collections: ["aangan"],
    tagline: "A tiny gold flower.",
    story: "Five petals in 22K with a granulated centre. Small enough to be a whisper.",
    occasions: ["daily", "festive"],
    making: { kind: "flat", amount: rupees(900) },
    model: { kind: "nosepin", params: { flower: 1 } },
    variants: [{ purity: "22K", net: 0.6 }],
    popularity: 54,
    age: 210,
  }),

  // Anklets
  product({
    slug: "ghungroo-anklets",
    name: "Ghungroo anklets, pair",
    category: "anklets",
    collections: ["aangan"],
    tagline: "Sterling payal with soft bells.",
    story:
      "A pair of sterling silver payal with small ghungroo bells. They sound like walking home.",
    occasions: ["festive", "daily", "wedding"],
    making: { kind: "perGram", rate: perGram(4_500) },
    model: { kind: "anklet", params: { bells: 1 } },
    variants: [{ purity: "S925", size: "10 in", net: 32 }],
    popularity: 75,
    age: 130,
  }),

  // Coins
  product({
    slug: "lakshmi-coin-5g",
    name: "Lakshmi coin, 5 g",
    category: "coins",
    gender: "unisex",
    tagline: "24K · 999, minted and sealed.",
    story:
      "A 5 g 24K coin with Lakshmi on the obverse and the Swarna monogram on the reverse, sealed in a tamper-evident card.",
    occasions: ["festive", "gifting"],
    making: { kind: "flat", amount: rupees(350) },
    model: { kind: "coin", params: { lakshmi: 1 } },
    variants: [{ purity: "24K", net: 5, stock: 20 }],
    popularity: 87,
    age: 700,
  }),
  product({
    slug: "gold-coin-10g",
    name: "Gold coin, 10 g",
    category: "coins",
    gender: "unisex",
    tagline: "24K · 999, the standard gift.",
    story: "The ten-gram coin — the unit gold is quoted in. Sealed with its assay card.",
    occasions: ["festive", "gifting"],
    making: { kind: "flat", amount: rupees(500) },
    model: { kind: "coin" },
    variants: [{ purity: "24K", net: 10, stock: 20 }],
    popularity: 78,
    age: 700,
  }),
  product({
    slug: "silver-coin-20g",
    name: "Silver coin, 20 g",
    category: "coins",
    gender: "unisex",
    tagline: "Silver 999 for Dhanteras.",
    story: "A 20 g coin in fine silver, the traditional Dhanteras purchase.",
    occasions: ["festive", "gifting"],
    making: { kind: "flat", amount: rupees(200) },
    model: { kind: "coin", params: { silver: 1 } },
    variants: [{ purity: "S999", net: 20, stock: 50 }],
    popularity: 65,
    age: 700,
  }),
];

// ── photographs ─────────────────────────────────────────────────────────────
// Free stock photographs (Pexels / Unsplash licences, credited in CREDITS.md). A real store
// uploads its own; where no photo is close to a design the piece keeps its 3D render only.
const photo = (file: string, alt: string) => ({
  src: `/photos/${file}.jpg`,
  alt,
  credit: "Pexels",
});
const PHOTOS: Record<string, { src: string; alt: string }> = {
  "taara-solitaire-ring": photo(
    "solitaire-ring",
    "Round brilliant diamond solitaire on a slim gold band",
  ),
  "utsav-temple-jhumkas": photo(
    "temple-jhumkas",
    "Gold jhumkas with kundan tops and emerald bead drops",
  ),
  "rekha-everyday-hoops": photo("gold-hoops", "A pair of plain gold hoop earrings"),
  "utsav-kundan-choker": photo(
    "kundan-choker",
    "Gold bridal choker with red and green beads and a matching maang tikka",
  ),
  "panna-teardrop-pendant": photo("emerald-pendant", "Emerald pendant on a fine chain"),
  "rope-chain-20": photo("rope-chain", "Fine gold chain on a white stand"),
  "box-chain-18": photo("box-chain", "Gold box chain on a white stand"),
  "utsav-carved-kada": photo("carved-kada", "Engraved gold bangles set with stones"),
  "rekha-tennis-bracelet": photo("tennis-bracelet", "Slim gold bracelet with a diamond line"),
  "platinum-link-bracelet": photo("link-bracelet", "Diamond line bracelet on a dark backdrop"),
  "gold-coin-10g": photo("gold-coin", "A pile of 24 carat gold coins"),
};
for (const p of products) {
  const img = PHOTOS[p.slug];
  if (img) p.images = [img];
}
