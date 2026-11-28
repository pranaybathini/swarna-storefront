import type { BasisPoints, CentiCarats, Milligrams, Paise, PaisePerGram } from "./units";

/**
 * Display formatting (brand guidelines §2.3, OJS-A2). The only place numbers become strings.
 * Indian digit grouping: ₹1,23,456.
 */
const inr0 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Rupees from paise. Also accepts a per-gram rate (paise per gram), which prints the same way. */
export function formatINR(
  p: Paise | PaisePerGram,
  opts: { paise?: boolean; sign?: boolean } = {},
): string {
  const neg = p < 0;
  const abs = Math.abs(p);
  const body = opts.paise ? inr2.format(abs / 100) : inr0.format(Math.round(abs / 100));
  const sign = neg ? "−" : opts.sign ? "+" : "";
  return `${sign}₹${body}`;
}

/** "₹11,500/g" — rates are shown to the rupee unless they have paise. */
export function formatRate(r: PaisePerGram): string {
  return `${formatINR(r, { paise: r % 100 !== 0 })}/g`;
}

const THIN = " ";
export const formatGrams = (w: Milligrams): string => `${(w / 1000).toFixed(3)}${THIN}g`;
export const formatCarats = (c: CentiCarats): string => `${(c / 100).toFixed(2)}${THIN}ct`;
export const formatBp = (b: BasisPoints): string => `${(b / 100).toFixed(b % 100 === 0 ? 0 : 2)}%`;

/** Lakh/crore prose form: "₹2 lakh", "₹1.5 crore". */
export function formatINRWords(p: Paise): string {
  const r = p / 100;
  if (r >= 1e7) return `₹${+(r / 1e7).toFixed(2)} crore`;
  if (r >= 1e5) return `₹${+(r / 1e5).toFixed(2)} lakh`;
  return formatINR(p);
}
