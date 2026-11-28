/**
 * Metal rates. A `RateSnapshot` is a full board of per-gram prices at an instant.
 *
 * The simulated market below powers the zero-backend demo and every test: a deterministic,
 * seeded random walk pinned to illustrative anchor prices (Brownian bridge between anchors).
 * It is NOT real market data — the UI labels it "Simulated".
 */
import { type Metal, type RateBoard, deriveBoard } from "./metal";
import { type PaisePerGram, perGram } from "./units";

export type RateSource = "simulated" | "feed" | "board";

export interface RateSnapshot {
  id: string;
  at: string; // ISO instant
  source: RateSource;
  board: RateBoard;
}

export interface RatePoint {
  date: string; // YYYY-MM-DD (IST)
  value: PaisePerGram; // reference purity per gram
}

/** Illustrative anchors, ₹ per gram of the reference purity (24K, silver 999, platinum 950). */
const ANCHORS: Record<Metal, [string, number][]> = {
  gold: [
    ["2021-01-01", 5050],
    ["2021-11-27", 4900],
    ["2022-11-27", 5300],
    ["2023-11-27", 6250],
    ["2024-11-27", 7750],
    ["2025-04-22", 9950],
    ["2025-10-17", 13150],
    ["2025-11-27", 12750],
    ["2026-05-15", 13500],
    ["2026-11-27", 13950],
  ],
  silver: [
    ["2021-01-01", 68],
    ["2021-11-27", 65],
    ["2022-11-27", 62],
    ["2023-11-27", 75],
    ["2024-11-27", 90],
    ["2025-10-14", 185],
    ["2025-11-27", 168],
    ["2026-11-27", 188],
  ],
  platinum: [
    ["2021-01-01", 2600],
    ["2021-11-27", 2500],
    ["2022-11-27", 2550],
    ["2023-11-27", 2600],
    ["2024-11-27", 2700],
    ["2025-11-27", 4700],
    ["2026-11-27", 5150],
  ],
};
const DAILY_VOL: Record<Metal, number> = { gold: 0.0085, silver: 0.016, platinum: 0.013 };
const SEEDS: Record<Metal, number> = { gold: 0x5a17, silver: 0x51a7, platinum: 0x91a7 };

/** mulberry32 — tiny, fast, good-enough deterministic PRNG. */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r: () => number) => {
  const u = Math.max(r(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
};

const DAY = 86_400_000;
const toDay = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
const fromDay = (d: number) => new Date(d * DAY).toISOString().slice(0, 10);

/** Calendar date in India for an instant. */
export function istDate(at: Date): string {
  return new Date(at.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
}

const cache = new Map<string, Float64Array>();

/** Daily closes (₹/g, float) from the first anchor up to `untilDay` inclusive. */
function series(metal: Metal, untilDay: number): { start: number; values: Float64Array } {
  const anchors = ANCHORS[metal];
  const start = toDay(anchors[0]![0]);
  const key = `${metal}:${untilDay}`;
  const hit = cache.get(key);
  if (hit) return { start, values: hit };

  const rnd = prng(SEEDS[metal]);
  const vol = DAILY_VOL[metal];
  const n = Math.max(untilDay, toDay(anchors.at(-1)![0])) - start + 1;
  const out = new Float64Array(n);

  for (let i = 0; i < anchors.length - 1; i++) {
    const [d0, p0] = anchors[i]!;
    const [d1, p1] = anchors[i + 1]!;
    const a = toDay(d0) - start;
    const b = toDay(d1) - start;
    const len = b - a;
    const walk = new Float64Array(len + 1);
    for (let k = 1; k <= len; k++) walk[k] = walk[k - 1]! + gauss(rnd) * vol;
    const l0 = Math.log(p0);
    const l1 = Math.log(p1);
    for (let k = 0; k <= len; k++) {
      const t = k / len;
      const bridge = walk[k]! - t * walk[len]!;
      out[a + k] = Math.exp(l0 + t * (l1 - l0) + bridge);
    }
  }
  // Beyond the last anchor: an unpinned walk, so the demo keeps "moving" in the future.
  const last = toDay(anchors.at(-1)![0]) - start;
  for (let k = last + 1; k < n; k++) out[k] = out[k - 1]! * Math.exp(gauss(rnd) * vol);

  if (cache.size > 12) cache.clear();
  cache.set(key, out);
  return { start, values: out };
}

const toPaise = (rupeesPerGram: number) => perGram(Math.round(rupeesPerGram * 100));

/** Simulated daily history of a metal's reference rate between two IST dates (inclusive). */
export function simulatedHistory(metal: Metal, from: string, to: string): RatePoint[] {
  const { start, values } = series(metal, toDay(to));
  const a = Math.max(toDay(from), start);
  const b = Math.min(toDay(to), start + values.length - 1);
  const pts: RatePoint[] = [];
  for (let d = a; d <= b; d++) pts.push({ date: fromDay(d), value: toPaise(values[d - start]!) });
  return pts;
}

/**
 * Simulated board at an instant. Within a day the price drifts from yesterday's close to today's
 * close in 15-minute steps (deterministic per step), so a page reload never "jumps" randomly.
 */
export function simulatedSnapshot(at: Date): RateSnapshot {
  const date = istDate(at);
  const day = toDay(date);
  const minutes = ((at.getTime() + 5.5 * 3_600_000) % DAY) / 60_000;
  const step = Math.floor(minutes / 15);
  const ref = {} as Record<Metal, PaisePerGram>;
  for (const metal of Object.keys(ANCHORS) as Metal[]) {
    const { start, values } = series(metal, day);
    const today = values[day - start] ?? values.at(-1)!;
    const prev = values[day - start - 1] ?? today;
    const t = step / 96;
    const jitter = (prng(SEEDS[metal] ^ (day * 97 + step))() - 0.5) * DAILY_VOL[metal] * 0.15;
    ref[metal] = toPaise((prev + (today - prev) * t) * (1 + jitter));
  }
  const stepAt = new Date(Date.parse(`${date}T00:00:00+05:30`) + step * 15 * 60_000);
  return {
    id: `sim-${date}-${step}`,
    at: stepAt.toISOString(),
    source: "simulated",
    board: deriveBoard(ref),
  };
}
