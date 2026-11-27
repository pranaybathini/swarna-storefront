/**
 * Indian ring and bangle sizes as physical dimensions, so a size can be drawn at true size.
 *
 * Ring sizes (Indian scale): size 1 is 40.8 mm around the inside, and each size adds 1 mm of
 * circumference. Bangle sizes are inches plus sixteenths of the inside diameter, written "2.6"
 * for 2 6/16 in, the way Indian jewellers label them.
 */
export type SizedKind = "ring" | "bangle";

const MM_PER_INCH = 25.4;

export function ringCircumferenceMm(size: number): number {
  return 39.8 + size;
}

export function innerDiameterMm(kind: SizedKind, size: string): number | null {
  if (kind === "ring") {
    const n = Number(size);
    if (!Number.isFinite(n) || n < 1 || n > 40) return null;
    return round1(ringCircumferenceMm(n) / Math.PI);
  }
  const m = /^(\d)\.(\d{1,2})$/.exec(size.trim());
  if (!m) return null;
  const sixteenths = Number(m[2]);
  if (sixteenths > 15) return null;
  return round1((Number(m[1]) + sixteenths / 16) * MM_PER_INCH);
}

/** The listed size nearest to a measured inside diameter. */
export function nearestSize(kind: SizedKind, sizes: string[], diameterMm: number): string | null {
  let best: string | null = null;
  let gap = Infinity;
  for (const s of sizes) {
    const d = innerDiameterMm(kind, s);
    if (d !== null && Math.abs(d - diameterMm) < gap) {
      gap = Math.abs(d - diameterMm);
      best = s;
    }
  }
  return best;
}

/** ISO/IEC 7810 ID-1: every bank card is this size, which makes it a ruler everyone owns. */
export const CARD_MM = { w: 85.6, h: 53.98 } as const;

const round1 = (x: number) => Math.round(x * 10) / 10;
