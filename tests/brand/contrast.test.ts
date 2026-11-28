/**
 * Brand guideline §4.3 as an executable check: if a token in globals.css changes, the pairings
 * the guidelines promise must still meet WCAG AA.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const token = (name: string) => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i"));
  if (!m) throw new Error(`token --${name} not found`);
  return m[1]!;
};
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const L = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [L(a), L(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

const BODY = 4.5;
const LARGE = 3;
const pairs: [string, string, number][] = [
  ["kajal", "ivory", BODY],
  ["stone", "ivory", BODY],
  ["stone", "sandal", BODY],
  ["swarna-deep", "ivory", BODY],
  ["kumkum", "ivory", BODY],
  ["panna", "ivory", BODY],
  ["neelam", "ivory", BODY],
  ["kajal", "swarna-light", BODY],
  ["swarna", "ivory", LARGE], // decorative / large only
];

describe("brand contrast (docs/05 §4.3)", () => {
  it.each(pairs)("%s on %s ≥ %s:1", (fg, bg, min) => {
    expect(ratio(token(fg), token(bg))).toBeGreaterThanOrEqual(min);
  });
});
