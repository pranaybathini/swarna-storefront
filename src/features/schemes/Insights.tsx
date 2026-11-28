"use client";
/**
 * Passbook insights.
 *
 *  Gold plans (Tola, Saral after conversion): the 22K rate across the plan with a dot on every
 *  day an instalment bought gold, and beneath it, on the same time axis, the gold accumulated.
 *  Two charts, one x-axis, never a dual y-axis. A shared crosshair reads both.
 *
 *  Value plans (Nidhi): what the rupee balance buys at today's rate, purity by purity.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useRpc } from "@/api/hooks";
import { formatGrams, formatINR } from "@/core/domain/format";
import { PURITIES, type Purity } from "@/core/domain/metal";
import { convert, type LedgerEntry, type Passbook } from "@/core/domain/scheme";
import type { Milligrams, Paise, PaisePerGram } from "@/core/domain/units";
import type { SchemeView } from "@/core/use-cases/schemes";
import { sourceLabel, timeIST } from "@/features/rates/labels";
import { cn } from "@/lib/cn";

const g = (mg: number) => formatGrams(mg as Milligrams);
const day = (d: string) => Date.parse(`${d.slice(0, 10)}T00:00:00Z`);
const fmtDay = (t: number, year = false) =>
  new Date(t).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    ...(year ? { year: "2-digit" } : {}),
    timeZone: "UTC",
  });
const istDay = (iso: string) =>
  new Date(Date.parse(iso) + 5.5 * 3_600_000).toISOString().slice(0, 10);

interface Buy {
  t: number;
  label: string;
  amount: Paise;
  rate: PaisePerGram;
  mg: Milligrams;
  total: Milligrams;
}

function buysOf(entries: LedgerEntry[]): Buy[] {
  let total = 0;
  const out: Buy[] = [];
  for (const x of [...entries].sort((a, b) => a.at.localeCompare(b.at))) {
    if (x.kind === "redemption" && x.mg) {
      total -= x.mg;
      continue;
    }
    if (!("rate" in x) || !x.rate || !("mg" in x) || !x.mg) continue;
    total += x.mg;
    const label =
      x.kind === "instalment"
        ? `Instalment ${x.month}`
        : x.kind === "bonus"
          ? "Store's month"
          : "Balance converted";
    out.push({
      t: day(istDay(x.at)),
      label,
      amount: x.amount,
      rate: x.rate,
      mg: x.mg as Milligrams,
      total: total as Milligrams,
    });
  }
  return out;
}

/** Container width, for a crisp pixel-space SVG. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(
      ([e]) => e && setW(Math.max(280, Math.round(e.contentRect.width))),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

const niceTicks = (lo: number, hi: number, n = 3) => {
  const step = (hi - lo) / n;
  const mag = 10 ** Math.floor(Math.log10(step));
  const s = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((m) => m >= step) ?? step;
  const out: number[] = [];
  for (let v = Math.ceil(lo / s) * s; v <= hi + 1e-9; v += s) out.push(v);
  return out;
};

export function GoldGrowth({ s }: { s: SchemeView }) {
  const e = s.enrolment;
  const purity = e.terms.purity as Purity;
  const { data: hist } = useRpc("rates.history", { purity, range: "1Y" });
  const buys = useMemo(() => buysOf(s.entries), [s.entries]);
  const [box, W] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const start = day(e.startDate) - 6 * 86_400_000;
  const prices = useMemo(
    () =>
      (hist ?? []).map((p) => ({ t: day(p.t), v: p.value as number })).filter((p) => p.t >= start),
    [hist, start],
  );
  if (!buys.length) return null;
  const end = Math.max(prices.at(-1)?.t ?? 0, buys.at(-1)!.t) + 3 * 86_400_000;

  const L = 64;
  const R = 16;
  const H1 = 190;
  const H2 = 130;
  const x = (t: number) => L + ((t - start) / (end - start)) * (W - L - R);
  const tAt = (px: number) => start + ((px - L) / (W - L - R)) * (end - start);

  const vals = [...prices.map((p) => p.v), ...buys.map((b) => b.rate)];
  const vmin = Math.min(...vals);
  const vmax = Math.max(...vals);
  const pad = (vmax - vmin) * 0.12 || vmax * 0.02;
  const y1 = (v: number) => 14 + (1 - (v - (vmin - pad)) / (vmax - vmin + 2 * pad)) * (H1 - 34);
  const gmax = Math.max(...buys.map((b) => b.total)) * 1.15;
  const y2 = (mg: number) => 10 + (1 - mg / gmax) * (H2 - 30);

  const line = prices
    .map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y1(p.v).toFixed(1)}`)
    .join("");
  // Gold held is a step: flat between purchases, rising on each one.
  let step = `M${x(start)},${y2(0)}`;
  let prev = 0;
  for (const b of buys) {
    step += `L${x(b.t)},${y2(prev)}L${x(b.t)},${y2(b.total)}`;
    prev = b.total;
  }
  step += `L${x(end)},${y2(prev)}`;
  const area = `${step}L${x(end)},${y2(0)}Z`;

  const rateTicks = niceTicks(vmin - pad, vmax + pad, 4).map((v) => Math.round(v / 100) * 100);
  const gTicks = niceTicks(0, gmax / 1000, 2).map((v) => v * 1000);
  const months: number[] = [];
  for (const d = new Date(start); d.getTime() <= end; d.setUTCMonth(d.getUTCMonth() + 1, 1)) {
    const m = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
    if (m >= start) months.push(m);
  }
  const every = W < 520 ? 2 : 1;

  // Hover: the nearest day; snap to a purchase within 4 days of the pointer.
  const ht = hover;
  const near =
    ht !== null
      ? buys.reduce<Buy | null>(
          (a, b) =>
            Math.abs(b.t - ht) < 4 * 86_400_000 && (!a || Math.abs(b.t - ht) < Math.abs(a.t - ht))
              ? b
              : a,
          null,
        )
      : null;
  const at = near ? near.t : ht;
  const priceAt =
    at !== null
      ? prices.reduce<{ t: number; v: number } | null>(
          (a, p) => (p.t <= at && (!a || p.t > a.t) ? p : a),
          null,
        )
      : null;
  const heldAt = at !== null ? (buys.filter((b) => b.t <= at).at(-1)?.total ?? 0) : 0;

  const paid = buys.reduce((s2, b) => s2 + b.amount, 0);
  const held = buys.at(-1)!.total;
  const avg = Math.round((paid * 1000) / Math.max(1, held));
  const worth = Math.round((held * s.rate) / 1000);
  const diff = worth - paid;

  const onMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const px = ev.clientX - r.left;
    if (px < L || px > W - R) return setHover(null);
    setHover(tAt(px));
  };

  return (
    <section aria-labelledby="growth-title" className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="growth-title" className="font-display text-h3">
            Your gold, month by month
          </h2>
          <p className="mt-1 max-w-[60ch] text-sm text-muted">
            Each instalment buys {PURITIES[purity].label} at that day&apos;s rate. The top chart is
            the rate; each dot is a day you bought. Below: the gold you hold.
          </p>
        </div>
      </div>

      <dl className="num mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xs bg-hairline sm:grid-cols-4">
        <Stat k="Gold accumulated" v={g(held)} accent />
        <Stat k="Average rate you paid" v={`${formatINR(avg as Paise)}/g`} />
        <Stat k="Rate today" v={`${formatINR(s.rate)}/g`} />
        <Stat
          k="Worth today vs paid"
          v={`${diff >= 0 ? "+" : "−"}${formatINR(Math.abs(diff) as Paise)}`}
          tone={diff >= 0 ? "up" : "down"}
        />
      </dl>

      <div ref={box} className="relative mt-4 rounded-xs border border-hairline bg-bg p-2 sm:p-3">
        <svg
          width={W}
          height={H1 + H2 + 24}
          className="block max-w-full touch-none select-none"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label={`${PURITIES[purity].label} rate across the plan, with ${buys.length} purchases, and gold held rising to ${g(held)}.`}
        >
          {/* ── rate ─────────────────────────── */}
          <text x={L} y={10} className="fill-muted text-[11px]">
            {PURITIES[purity].label} rate, ₹/g
          </text>
          {rateTicks.map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R} y1={y1(v)} y2={y1(v)} className="stroke-hairline" />
              <text x={L - 8} y={y1(v) + 4} textAnchor="end" className="num fill-muted text-[11px]">
                {formatINR(v as Paise)}
              </text>
            </g>
          ))}
          <path
            d={line}
            fill="none"
            className="stroke-accent"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {buys.map((b) => (
            <circle
              key={`r${b.t}`}
              cx={x(b.t)}
              cy={y1(b.rate)}
              r={near === b ? 6 : 4.5}
              className="fill-accent-text stroke-bg"
              strokeWidth={2}
            />
          ))}

          {/* ── gold held ────────────────────── */}
          <g transform={`translate(0 ${H1 + 4})`}>
            <text x={L} y={4} className="fill-muted text-[11px]">
              Gold held
            </text>
            {gTicks.map((v) => (
              <g key={v}>
                <line x1={L} x2={W - R} y1={y2(v)} y2={y2(v)} className="stroke-hairline" />
                <text
                  x={L - 8}
                  y={y2(v) + 4}
                  textAnchor="end"
                  className="num fill-muted text-[11px]"
                >
                  {v ? `${(v / 1000).toFixed(v % 1000 ? 1 : 0)} g` : "0"}
                </text>
              </g>
            ))}
            <path d={area} className="fill-accent/15" />
            <path
              d={step}
              fill="none"
              className="stroke-accent-text"
              strokeWidth={2}
              strokeLinejoin="round"
            />
            {buys.map((b) => (
              <circle
                key={`g${b.t}`}
                cx={x(b.t)}
                cy={y2(b.total)}
                r={near === b ? 5.5 : 3.5}
                className="fill-accent-text stroke-bg"
                strokeWidth={2}
              />
            ))}
            {/* end label: the headline number, once */}
            <text
              x={x(buys.at(-1)!.t) + 8}
              y={y2(held) - 8}
              className="num fill-ink text-[12px] font-medium"
            >
              {g(held)}
            </text>
            {months.map((m, i) =>
              i % every ? null : (
                <text
                  key={m}
                  x={x(m)}
                  y={H2 + 8}
                  textAnchor="middle"
                  className="fill-muted text-[11px]"
                >
                  {fmtDay(m).replace(/^\d+ /, "")}
                </text>
              ),
            )}
          </g>

          {at !== null ? (
            <line
              x1={x(at)}
              x2={x(at)}
              y1={14}
              y2={H1 + H2 - 16}
              className="stroke-ink/40"
              strokeDasharray="3 3"
              pointerEvents="none"
            />
          ) : null}
        </svg>

        {at !== null ? (
          <div
            className="pointer-events-none absolute top-3 z-10 w-56 rounded-xs border border-hairline bg-bg/95 p-3 text-sm shadow-soft backdrop-blur-sm"
            style={
              x(at) > W / 2
                ? { left: Math.max(8, x(at) - 232) }
                : { left: Math.min(W - 232, x(at) + 16) }
            }
          >
            <p className="font-medium">{near ? near.label : fmtDay(at, true)}</p>
            {near ? <p className="text-xs text-muted">{fmtDay(near.t, true)}</p> : null}
            <dl className="num mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
              {near ? (
                <>
                  <dt className="text-muted">Paid</dt>
                  <dd className="text-right">{formatINR(near.amount)}</dd>
                  <dt className="text-muted">At</dt>
                  <dd className="text-right">{formatINR(near.rate)}/g</dd>
                  <dt className="text-muted">Bought</dt>
                  <dd className="text-right text-accent-text">+ {g(near.mg)}</dd>
                </>
              ) : priceAt ? (
                <>
                  <dt className="text-muted">Rate</dt>
                  <dd className="text-right">{formatINR(priceAt.v as Paise)}/g</dd>
                </>
              ) : null}
              <dt className="text-muted">Gold held</dt>
              <dd className="text-right font-medium">{g(heldAt)}</dd>
            </dl>
          </div>
        ) : null}
      </div>

      <details className="mt-3 text-sm">
        <summary className="text-muted hover:text-ink">Show as a table</summary>
        <table className="num mt-2 w-full max-w-xl">
          <thead>
            <tr className="border-b border-hairline text-left text-muted">
              <th className="py-1.5 font-normal">Date</th>
              <th className="py-1.5 font-normal">Entry</th>
              <th className="py-1.5 text-right font-normal">Rate</th>
              <th className="py-1.5 text-right font-normal">Bought</th>
              <th className="py-1.5 text-right font-normal">Held</th>
            </tr>
          </thead>
          <tbody>
            {buys.map((b) => (
              <tr key={b.t} className="border-b border-hairline">
                <td className="py-1.5">{fmtDay(b.t, true)}</td>
                <td className="py-1.5 font-sans">{b.label}</td>
                <td className="py-1.5 text-right">{formatINR(b.rate)}</td>
                <td className="py-1.5 text-right">{g(b.mg)}</td>
                <td className="py-1.5 text-right">{g(b.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

function Stat({
  k,
  v,
  accent,
  tone,
}: {
  k: string;
  v: string;
  accent?: boolean;
  tone?: "up" | "down";
}) {
  return (
    <div className="bg-bg p-4">
      <dt className="text-xs text-muted">{k}</dt>
      <dd
        className={cn(
          "mt-1 text-xl font-medium tracking-[-0.01em]",
          accent && "text-accent-text",
          tone === "up" && "text-panna",
          tone === "down" && "text-kumkum",
        )}
      >
        {v}
      </dd>
    </div>
  );
}

/** Value plans: the rupee balance, and what it buys at today's rate. */
export function BalanceBuys({ s }: { s: SchemeView }) {
  const pb: Passbook = s.passbook;
  const { data } = useRpc("rates.current", {});
  const balance = pb.cash;
  const [amount, setAmount] = useState<number | null>(null);
  const shown = (amount !== null ? amount * 100 : balance) as Paise;
  const board = data?.current.board;
  const rows: Purity[] = ["24K", "22K", "18K"];
  const waived =
    s.enrolment.terms.kind === "value" &&
    s.enrolment.terms.benefit.kind === "making-waiver" &&
    !pb.benefitForfeited;
  return (
    <section
      aria-labelledby="buys-title"
      className="mt-10 overflow-hidden rounded-xs border border-hairline"
    >
      <div className="grid gap-px bg-hairline md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="bg-espresso p-6 text-ivory sm:p-8">
          <p className="text-[0.75rem] tracking-[0.18em] text-ivory/60 uppercase">
            Accumulated so far
          </p>
          <p className="num mt-2 text-[2.5rem] leading-none font-medium tracking-[-0.02em]">
            {formatINR(balance)}
          </p>
          <p className="mt-3 text-sm text-ivory/70">
            {pb.paidCount} instalments in rupees. Your balance stays in rupees; it becomes jewellery
            when you redeem.
          </p>
          <label className="mt-6 block text-sm">
            <span className="text-ivory/60">Try another amount (₹)</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step={1000}
              value={amount ?? Math.round(balance / 100)}
              onChange={(ev) =>
                setAmount(ev.target.value === "" ? 0 : Math.max(0, Number(ev.target.value)))
              }
              className="num mt-1.5 h-11 w-full rounded-xs border border-ivory/20 bg-ivory/[0.06] px-3 text-ivory focus:border-champagne focus:outline-none"
            />
          </label>
          {amount !== null ? (
            <button
              className="mt-2 text-xs text-ivory/60 underline underline-offset-2 hover:text-ivory"
              onClick={() => setAmount(null)}
            >
              Back to my balance
            </button>
          ) : null}
        </div>
        <div className="bg-bg p-6 sm:p-8">
          <h2 id="buys-title" className="font-display text-h3">
            At today&apos;s rate, {amount !== null ? "that" : "it"} buys
          </h2>
          {data ? (
            <p className="num mt-1 text-xs text-muted">
              {timeIST(data.current.at)} IST · {sourceLabel(data.current.source)}
            </p>
          ) : null}
          <ul className="mt-5 divide-y divide-hairline border-y border-hairline">
            {rows.map((p) => {
              const rate = board?.[p] as PaisePerGram | undefined;
              const mg = rate ? convert(shown, rate).mg : 0;
              return (
                <li
                  key={p}
                  className={cn(
                    "grid grid-cols-[1fr_auto] items-baseline gap-4 py-3",
                    p === s.enrolment.terms.purity && "font-medium",
                  )}
                >
                  <span>
                    {PURITIES[p].label}
                    <span className="num ml-2 text-sm font-normal text-muted">
                      {rate ? `${formatINR(rate)}/g` : "…"}
                    </span>
                  </span>
                  <span className="num text-xl text-accent-text">{rate ? g(mg) : "—"}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-sm text-muted">
            Metal value only, before GST.{" "}
            {waived ? (
              <>
                Redeem on jewellery and <span className="text-ink">making charges are waived</span>{" "}
                up to your balance, so more of it goes into gold.
              </>
            ) : (
              "Making charges and GST are added on the piece you choose."
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
