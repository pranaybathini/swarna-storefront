/**
 * The live market: today's international spot prices for gold, silver and platinum in rupees,
 * fetched from the browser once a day and turned into an Indian board rate.
 *
 * Source: the open currency-api dataset (github.com/fawazahmed0/exchange-api). It is published
 * daily on two CDNs, needs no key and sends `Access-Control-Allow-Origin: *`, so the client can
 * call it directly. It gives rupees per troy ounce of XAU / XAG / XPT.
 *
 *   board rate (₹/g) = spot ₹/oz ÷ 31.1035 × fineness × (1 + import duty for that metal)
 *
 * GST is not in the board rate: it is added in the price breakup, as on any jeweller's bill.
 *
 * The rest of the app still needs a full history (charts, scheme months gone by). That comes
 * from the simulated series, scaled evenly so it ends at today's live close.
 * If the fetch fails, everything falls back to the simulation and says so ("Simulated").
 */
import { deriveBoard, REFERENCE_PURITY, PURITIES, type Metal } from "@/core/domain/metal";
import { istDate, simulatedHistory, simulatedSnapshot, type RatePoint, type RateSnapshot } from "@/core/domain/rates";
import { perGram, type PaisePerGram } from "@/core/domain/units";
import type { MarketFeed } from "@/core/ports";

export const LIVE_SOURCES = [
  "https://latest.currency-api.pages.dev/v1/currencies/inr.json",
  "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/inr.json",
];
/**
 * Import duty added to the international price, by metal. Gold: 10% basic customs duty + 5% AIDC
 * (15% since 13 May 2026, Notifications 15/2026 and 16/2026-Customs; it was 6% from July 2024).
 * Silver and platinum stay at the earlier 6%. Update these when the duty changes; a Budget can.
 */
export const IMPORT_DUTY: Record<Metal, number> = { gold: 0.15, silver: 0.06, platinum: 0.06 };
const TROY_OUNCE_G = 31.1034768;
const KEY = "swarna.live-rates.v2";
const CODES: Record<Metal, string> = { gold: "xau", silver: "xag", platinum: "xpt" };

export interface LiveRates {
  /** The dataset's own date (YYYY-MM-DD). */
  date: string;
  /** When we fetched it. */
  fetchedAt: string;
  /** ₹ per troy ounce of pure metal. */
  spot: Record<Metal, number>;
  /** Board rate for the reference purity of each metal, paise per gram. */
  ref: Record<Metal, PaisePerGram>;
  source: string;
}

let live: LiveRates | null = null;
const listeners = new Set<() => void>();

export const liveRates = {
  get: () => live,
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => void listeners.delete(cb);
  },
};

/** Spot ₹/oz → board paise/g for the metal's reference purity. */
export function boardFromSpot(metal: Metal, inrPerOz: number): PaisePerGram {
  const fineness = PURITIES[REFERENCE_PURITY[metal]].fineness / 1000;
  return perGram(Math.round(((inrPerOz / TROY_OUNCE_G) * fineness * (1 + IMPORT_DUTY[metal])) * 100));
}

function parse(json: unknown, source: string): LiveRates | null {
  const d = json as { date?: string; inr?: Record<string, number> };
  if (!d?.date || !d.inr) return null;
  const spot = {} as Record<Metal, number>;
  const ref = {} as Record<Metal, PaisePerGram>;
  for (const metal of Object.keys(CODES) as Metal[]) {
    const perInr = d.inr[CODES[metal]];
    if (!perInr || !Number.isFinite(perInr) || perInr <= 0) return null;
    spot[metal] = 1 / perInr; // the dataset gives ounces per rupee
    ref[metal] = boardFromSpot(metal, spot[metal]);
  }
  // Sanity band: reject obviously broken data rather than mis-price the store.
  if (ref.gold < 3_000_00 || ref.gold > 60_000_00) return null;
  return { date: d.date, fetchedAt: new Date().toISOString(), spot, ref, source };
}

function set(next: LiveRates | null) {
  live = next;
  for (const cb of listeners) cb();
}

function readCache(): LiveRates | null {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    return raw ? (JSON.parse(raw) as LiveRates) : null;
  } catch {
    return null;
  }
}

let inflight: Promise<LiveRates | null> | null = null;

/**
 * Load today's rates: from the browser's cache if already fetched today (IST), else from the
 * network. Safe to call often; it fetches at most once per day per browser.
 */
export function refreshLiveRates(now = new Date()): Promise<LiveRates | null> {
  const today = istDate(now);
  const cached = live ?? readCache();
  if (cached && istDate(new Date(cached.fetchedAt)) === today) {
    if (live !== cached) set(cached);
    return Promise.resolve(cached);
  }
  if (cached && !live) set(cached); // yesterday's live data beats the simulation while we fetch
  inflight ??= (async () => {
    for (const url of LIVE_SOURCES) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(8000), ...(typeof window === "undefined" ? {} : { cache: "no-store" as const }) });
        if (!res.ok) continue;
        const parsed = parse(await res.json(), new URL(url).host);
        if (!parsed) continue;
        try {
          if (typeof window !== "undefined") window.localStorage.setItem(KEY, JSON.stringify(parsed));
        } catch {}
        set(parsed);
        return parsed;
      } catch {
        // try the next mirror
      }
    }
    return live;
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

/**
 * Multiplier that takes the simulated close to the live close. Applied evenly to the whole
 * series: a fade would draw a trend that never happened, so history keeps the simulation's
 * shape (it is labelled as such) and simply ends at the real price.
 */
function factorFor(metal: Metal, _date: string, l: LiveRates): number {
  const [sim] = simulatedHistory(metal, l.date, l.date);
  return sim ? l.ref[metal] / sim.value : 1;
}

/** The market feed the app reads. Simulated until live data arrives, calibrated after. */
export const liveMarket: MarketFeed = {
  snapshot(at: Date): RateSnapshot {
    const sim = simulatedSnapshot(at);
    const l = live;
    if (!l) return sim;
    const date = istDate(at);
    const ref = {} as Record<Metal, PaisePerGram>;
    for (const metal of Object.keys(CODES) as Metal[]) {
      ref[metal] = perGram(Math.round(sim.board[REFERENCE_PURITY[metal]] * factorFor(metal, date, l)));
    }
    return { ...sim, id: sim.id.replace(/^sim-/, `live${l.date.replaceAll("-", "")}-`), source: "feed", board: deriveBoard(ref) };
  },
  history(metal: Metal, from: string, to: string): RatePoint[] {
    const pts = simulatedHistory(metal, from, to);
    const l = live;
    if (!l) return pts;
    return pts.map((p) => ({ date: p.date, value: perGram(Math.round(p.value * factorFor(metal, p.date, l))) }));
  },
};
