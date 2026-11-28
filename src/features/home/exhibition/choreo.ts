/**
 * The exhibition's timing, shared by the 3D scene and the DOM so they never drift.
 *
 * The chapter coordinate c comes from the text: chapter i's block crossing the reading line
 * takes c from i to i + 1 (c = i + 0.5 when it is centred). Everything is a pure function of c,
 * so scrolling back up reconstructs every earlier state exactly.
 */
export const CHAPTERS = 5;

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** Smootherstep: zero velocity and acceleration at both ends, so blends never kick. */
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** Neighbouring chapters blend over ±HALF a chapter around their boundary; the rest holds. */
export const HALF = 0.25;

/** Weight of chapter states at coordinate c: [index of lower state, blend 0..1 toward next]. */
export function blend(c: number): [number, number] {
  const x = Math.min(CHAPTERS - 1, Math.max(0, c - 0.5));
  const i = Math.min(CHAPTERS - 2, Math.floor(x));
  return [i, smooth(0.5 - HALF, 0.5 + HALF, x - i)];
}

/** Progress (0..1 of the whole exhibition) at local position `l` of chapter `i`. */
export const at = (i: number, l: number) => (i + l) / CHAPTERS;

/** Chapter 4 (index 3): the price comes apart in this order. Local thresholds 0..1. */
export const PRICE_STEPS = [
  { step: "metal", at: 0.27 },
  { step: "making", at: 0.36 },
  { step: "stones", at: 0.45 },
  { step: "hallmark", at: 0.54 },
  { step: "gst", at: 0.62 },
  { step: "total", at: 0.7 },
] as const;

/** The step showing at local position l of the price chapter ("whole" before the first). */
export function priceStepAt(l: number): PriceStep | "whole" {
  let s: PriceStep | "whole" = "whole";
  for (const x of PRICE_STEPS) if (l >= x.at) s = x.step;
  return s;
}
export type PriceStep = (typeof PRICE_STEPS)[number]["step"];

/** Chapter 5 (index 4): instalment k (0-based) lands across this local window. */
export const coinWindow = (k: number): [number, number] => [0.2 + k * 0.034, 0.27 + k * 0.034];
/** Instalments landed at local position l. */
export const coinsAt = (l: number, n: number) => {
  let k = 0;
  while (k < n && l >= coinWindow(k)[1] - 0.02) k++;
  return k;
};
/** The passbook is spent: coins gather into the piece they buy. */
export const MERGE: [number, number] = [0.66, 0.8];

/** The ground never changes; only the light does. Glow centre (% of the stage) and strength per chapter. */
export const GLOW = {
  at: [0.5, 1.5, 2.5, 3.5, 4.5],
  x: [50, 50, 64, 46, 50],
  y: [46, 34, 58, 44, 56],
  o: [1, 0.8, 0.45, 0.75, 0.9],
};
