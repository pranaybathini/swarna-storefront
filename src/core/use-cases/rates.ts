import {
  PURITIES,
  REFERENCE_PURITY,
  deriveBoard,
  type Metal,
  type Purity,
  type RateBoard,
} from "../domain/metal";
import { istDate, simulatedSnapshot, type RateSnapshot } from "../domain/rates";
import { perGram, type PaisePerGram } from "../domain/units";
import type { Ctx } from "../ports";
import type { Range } from "../schemas";

export interface RatesView {
  current: RateSnapshot;
  /** Yesterday's closing board, for "▲ ₹40 since yesterday". */
  previous: RateBoard;
  /** The raw market snapshot, so admins can see board vs feed margin. */
  feed: RateSnapshot;
}

const shiftDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/**
 * Today's effective board: an admin-published board for today's IST date wins over the feed
 * (jewellers set their own board rate — research §5). Otherwise the market feed is used.
 */
export async function currentRates(ctx: Ctx): Promise<RatesView> {
  const now = ctx.clock.now();
  const today = istDate(now);
  const feed = ctx.market.snapshot(now);
  // Newest board already in force; a scheduled board (effective later) is skipped until its time.
  const board = (await ctx.repos.rates.boards(20)).find((b) => Date.parse(b.at) <= now.getTime());
  const boardIsLive = board && istDate(new Date(board.at)) === today;
  const yesterday = shiftDays(today, -1);
  const ref = {} as Record<Metal, PaisePerGram>;
  for (const metal of ["gold", "silver", "platinum"] as const) {
    const [pt] = ctx.market.history(metal, yesterday, yesterday);
    ref[metal] = pt?.value ?? feed.board[REFERENCE_PURITY[metal]];
  }
  return { current: boardIsLive ? board : feed, previous: deriveBoard(ref), feed };
}

export interface HistoryPoint {
  /** YYYY-MM-DD for daily ranges, ISO instant for 1D. */
  t: string;
  value: PaisePerGram;
}

const RANGE_DAYS: Record<Exclude<Range, "1D">, number> = {
  "1W": 7,
  "1M": 30,
  "1Y": 365,
  "5Y": 365 * 5,
};

/** Rate history for one purity, scaled from its metal's reference series by fineness. */
export async function rateHistory(
  ctx: Ctx,
  input: { purity: Purity; range: Range },
): Promise<HistoryPoint[]> {
  const { metal, fineness } = PURITIES[input.purity];
  const refFineness = PURITIES[REFERENCE_PURITY[metal]].fineness;
  const scale = (v: number) => perGram(Math.round((v * fineness) / refFineness / 100) * 100);
  const now = ctx.clock.now();
  const { current } = await currentRates(ctx);

  if (input.range === "1D") {
    const startOfDay = Date.parse(`${istDate(now)}T00:00:00+05:30`);
    const pts: HistoryPoint[] = [];
    for (let t = startOfDay; t <= now.getTime(); t += 15 * 60_000) {
      const s = ctx.market.snapshot(new Date(t));
      pts.push({ t: s.at, value: s.board[input.purity] });
    }
    pts.push({ t: now.toISOString(), value: current.board[input.purity] });
    return dedupe(pts);
  }

  const to = istDate(now);
  const from = shiftDays(to, -RANGE_DAYS[input.range]);
  const raw = ctx.market.history(metal, from, to);
  // Weekly sampling keeps 5Y charts light (~260 points) without losing shape.
  const step = input.range === "5Y" ? 7 : 1;
  const pts = raw
    .filter((_, i) => i % step === 0 || i === raw.length - 1)
    .map((p) => ({ t: p.date, value: scale(p.value) }));
  // The chart must end exactly at the ticker's number (OJS-P2 consistency).
  if (pts.length) pts[pts.length - 1] = { t: to, value: current.board[input.purity] };
  return pts;
}

function dedupe(pts: HistoryPoint[]): HistoryPoint[] {
  const seen = new Set<string>();
  return pts.filter((p) => (seen.has(p.t) ? false : (seen.add(p.t), true)));
}

/**
 * The board in force at a past instant: an admin board published that IST day (at or before
 * the instant) wins, otherwise the market feed at that instant. Used to convert scheme money at
 * the rate of the day it was due, and to honour a quote by the snapshot it was priced on.
 */
export async function rateAt(ctx: Ctx, at: Date): Promise<RateSnapshot> {
  const day = istDate(at);
  const boards = await ctx.repos.rates.boards(400);
  const board = boards.find(
    (b) => istDate(new Date(b.at)) === day && Date.parse(b.at) <= at.getTime(),
  );
  return board ?? ctx.market.snapshot(at);
}

/** Re-derive a snapshot from its id (quotes carry it). Simulated ids encode their instant. */
export async function snapshotById(ctx: Ctx, id: string): Promise<RateSnapshot | null> {
  const m = /^(sim|live\d{8})-(\d{4}-\d{2}-\d{2})-(\d+)$/.exec(id);
  if (m) {
    const at = new Date(Date.parse(`${m[2]}T00:00:00+05:30`) + Number(m[3]) * 15 * 60_000);
    // A quote priced before the live rates arrived still re-derives from the simulation.
    const s = m[1] === "sim" ? simulatedSnapshot(at) : ctx.market.snapshot(at);
    return s.id === id ? s : null;
  }
  return (await ctx.repos.rates.boards(400)).find((b) => b.id === id) ?? null;
}
