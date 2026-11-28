import type { PaisePerGram } from "./units";

export type Metal = "gold" | "silver" | "platinum";

export const PURITIES = {
  "24K": { metal: "gold", fineness: 999, label: "24K · 999" },
  "22K": { metal: "gold", fineness: 916, label: "22K · 916" },
  "18K": { metal: "gold", fineness: 750, label: "18K · 750" },
  "14K": { metal: "gold", fineness: 585, label: "14K · 585" },
  "9K": { metal: "gold", fineness: 375, label: "9K · 375" },
  S999: { metal: "silver", fineness: 999, label: "Silver 999" },
  S925: { metal: "silver", fineness: 925, label: "Silver 925" },
  PT950: { metal: "platinum", fineness: 950, label: "Platinum 950" },
} as const satisfies Record<string, { metal: Metal; fineness: number; label: string }>;

export type Purity = keyof typeof PURITIES;
export const PURITY_CODES = Object.keys(PURITIES) as Purity[];

/** The reference purity each metal's market rate is quoted in. */
export const REFERENCE_PURITY: Record<Metal, Purity> = {
  gold: "24K",
  silver: "S999",
  platinum: "PT950",
};

export type GoldColour = "yellow" | "rose" | "white";

/** A full board of per-gram rates, one per purity. */
export type RateBoard = Record<Purity, PaisePerGram>;

/**
 * Derive a full board from the three reference rates by fineness ratio, rounded to the rupee
 * like a real jeweller's board. Admins can override individual purities afterwards.
 */
export function deriveBoard(ref: Record<Metal, PaisePerGram>): RateBoard {
  const out = {} as Record<Purity, number>;
  for (const code of Object.keys(PURITIES) as Purity[]) {
    const p = PURITIES[code];
    const refP = PURITIES[REFERENCE_PURITY[p.metal]];
    const raw = (ref[p.metal] * p.fineness) / refP.fineness;
    out[code] = Math.round(raw / 100) * 100;
  }
  return out as RateBoard;
}
