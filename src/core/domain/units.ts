/**
 * Units & arithmetic (ADR-0002).
 *
 * Every monetary value is an integer number of paise, every weight an integer number of
 * milligrams, every percentage an integer number of basis points (1% = 100 bp).
 * The brands make it a compile error to add paise to milligrams.
 */

declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

export type Paise = Brand<number, "Paise">;
export type Milligrams = Brand<number, "Milligrams">;
export type BasisPoints = Brand<number, "BasisPoints">;
export type PaisePerGram = Brand<number, "PaisePerGram">;
/** Carat weight of stones, in hundredths of a carat (0.42 ct = 42). */
export type CentiCarats = Brand<number, "CentiCarats">;

function assertSafeInt(n: number, what: string): void {
  if (!Number.isSafeInteger(n)) throw new RangeError(`${what} must be a safe integer, got ${n}`);
}

export const paise = (n: number): Paise => (assertSafeInt(n, "Paise"), n as Paise);
export const rupees = (n: number): Paise => paise(Math.round(n * 100));
export const mg = (n: number): Milligrams => (assertSafeInt(n, "Milligrams"), n as Milligrams);
export const grams = (n: number): Milligrams => mg(Math.round(n * 1000));
export const bp = (n: number): BasisPoints => (assertSafeInt(n, "BasisPoints"), n as BasisPoints);
export const percent = (n: number): BasisPoints => bp(Math.round(n * 100));
export const perGram = (n: number): PaisePerGram => (
  assertSafeInt(n, "PaisePerGram"),
  n as PaisePerGram
);
export const cct = (n: number): CentiCarats => (assertSafeInt(n, "CentiCarats"), n as CentiCarats);

export const ZERO = 0 as Paise;

/**
 * Exact `a * b / c` with round-half-up, computed in BigInt so intermediate products
 * never lose precision. Only non-negative inputs are meaningful in this domain.
 */
export function mulDivHalfUp(a: number, b: number, c: number): number {
  if (c <= 0) throw new RangeError("divisor must be positive");
  if (a < 0 || b < 0) throw new RangeError("mulDivHalfUp expects non-negative operands");
  const num = BigInt(a) * BigInt(b);
  const den = BigInt(c);
  const q = num / den;
  const r = num % den;
  return Number(r * 2n >= den ? q + 1n : q);
}

/** Value of `weight` of metal at `rate` (paise per gram). */
export const metalValue = (weight: Milligrams, rate: PaisePerGram): Paise =>
  paise(mulDivHalfUp(weight, rate, 1000));

/** `amount × bps / 10 000`, rounded half-up to the paisa. */
export const applyBp = (amount: Paise, rate: BasisPoints): Paise =>
  paise(mulDivHalfUp(amount, rate, 10_000));

export const add = (...xs: Paise[]): Paise => paise(xs.reduce((s, x) => s + x, 0));
export const sub = (a: Paise, b: Paise): Paise => paise(a - b);
export const min = (a: Paise, b: Paise): Paise => (a < b ? a : b);
export const times = (a: Paise, n: number): Paise => paise(a * n);

/** Round to the nearest rupee, half-up. Returns the rounded total and the round-off line. */
export function roundToRupee(amount: Paise): { total: Paise; roundOff: Paise } {
  const total = paise(mulDivHalfUp(amount, 1, 100) * 100);
  return { total, roundOff: paise(total - amount) };
}
