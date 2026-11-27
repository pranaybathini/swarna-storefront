"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useRpc } from "@/api/hooks";
import type { ProcOutput } from "@/core/api/procedures";
import { formatINR, formatRate } from "@/core/domain/format";
import { PURITIES, PURITY_CODES, type Metal, type Purity } from "@/core/domain/metal";
import type { Range } from "@/core/schemas";
import type { Paise } from "@/core/domain/units";
import { cn } from "@/lib/cn";
import { Delta } from "@/ui/Delta";
import { sourceLabel, timeIST } from "./RateStrip";

const RateChart = dynamic(() => import("./RateChart").then((m) => m.RateChart), { ssr: false, loading: () => <div className="h-[clamp(260px,42vw,420px)] animate-pulse bg-surface" /> });

const RANGES: Range[] = ["1D", "1W", "1M", "1Y", "5Y"];
const RANGE_LABEL: Record<Range, string> = { "1D": "today", "1W": "this week", "1M": "this month", "1Y": "this year", "5Y": "in five years" };
const METALS: { id: Metal; label: string; default: Purity }[] = [
  { id: "gold", label: "Gold", default: "22K" },
  { id: "silver", label: "Silver", default: "S999" },
  { id: "platinum", label: "Platinum", default: "PT950" },
];

function Segmented<T extends string>({ label, options, value, onChange, render }: { label: string; options: T[]; value: T; onChange: (v: T) => void; render?: (v: T) => string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xs border border-hairline-strong p-0.5">
      {options.map((o) => (
        <button key={o} role="radio" aria-checked={o === value} onClick={() => onChange(o)} className={cn("num h-9 min-w-11 rounded-[1px] px-3 text-sm transition-colors", o === value ? "bg-ink text-bg" : "text-muted hover:text-ink")}>
          {render ? render(o) : o}
        </button>
      ))}
    </div>
  );
}

export function RatesBoard({ initial }: { initial?: ProcOutput<"rates.current"> | undefined }) {
  const { data: rates } = useRpc("rates.current", {}, { refetchInterval: 60_000, ...(initial ? { initialData: initial } : {}) });
  const [metal, setMetal] = useState<Metal>("gold");
  const [purity, setPurity] = useState<Purity>("22K");
  const [range, setRange] = useState<Range>("1M");
  const { data: hist, isError } = useRpc("rates.history", { purity, range }, { refetchInterval: range === "1D" ? 60_000 : false, placeholderData: (p) => p });

  const first = hist?.[0]?.value ?? 0;
  const last = hist?.at(-1)?.value ?? 0;
  const change = last - first;
  const pct = first ? (change / first) * 100 : 0;
  const purities = PURITY_CODES.filter((p) => PURITIES[p].metal === metal);

  return (
    <>
      <section aria-labelledby="board" className="mt-10">
        <h2 id="board" className="sr-only">Today&apos;s board</h2>
        <div className="overflow-x-auto">
          <table className="num w-full min-w-[34rem] text-left">
            <thead className="text-sm text-muted">
              <tr className="border-b border-hairline">
                <th scope="col" className="py-3 font-medium">Purity</th>
                <th scope="col" className="py-3 text-right font-medium">Per gram</th>
                <th scope="col" className="py-3 text-right font-medium">Per 10 g</th>
                <th scope="col" className="py-3 text-right font-medium">Since yesterday</th>
              </tr>
            </thead>
            <tbody>
              {PURITY_CODES.map((p) => (
                <tr key={p} className="border-b border-hairline">
                  <th scope="row" className="py-3 font-normal">{PURITIES[p].label}</th>
                  <td className="py-3 text-right font-medium">{rates ? formatRate(rates.current.board[p]) : "—"}</td>
                  <td className="py-3 text-right">{rates ? formatINR((rates.current.board[p] * 10) as Paise) : "—"}</td>
                  <td className="py-3 text-right">{rates ? <Delta value={(rates.current.board[p] - rates.previous[p]) as Paise} /> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rates ? (
          <p className="mt-3 text-sm text-muted">
            {sourceLabel(rates.current.source)} at {timeIST(rates.current.at)} IST. Rates include no GST; GST is added to the final price of a piece.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="history" className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 id="history" className="font-display text-h3">{PURITIES[purity].label} per gram</h2>
            {hist && hist.length > 1 ? (
              <p className="mt-1 text-muted">
                <span className="num text-ink">{formatINR(last as unknown as Paise)}</span>, <Delta value={change as Paise} /> <span className="num">({pct >= 0 ? "+" : "−"}{Math.abs(pct).toFixed(1)}%)</span> {RANGE_LABEL[range]}
              </p>
            ) : null}
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Segmented label="Metal" options={METALS.map((m) => m.id)} value={metal} onChange={(m) => { setMetal(m); setPurity(METALS.find((x) => x.id === m)!.default); }} render={(m) => METALS.find((x) => x.id === m)!.label} />
          {purities.length > 1 ? <Segmented label="Purity" options={purities} value={purity} onChange={setPurity} render={(p) => p.replace(/^S/, "")} /> : null}
          <div className="sm:ml-auto"><Segmented label="Range" options={RANGES} value={range} onChange={setRange} /></div>
        </div>
        <div className="mt-6">
          {isError ? (
            <p className="py-16 text-muted">The rate history didn&apos;t load. Try again in a moment.</p>
          ) : hist ? (
            <RateChart points={hist} metal={metal} intraday={range === "1D"} label={`${PURITIES[purity].label} rate per gram, ${RANGE_LABEL[range]}: from ${formatINR(first as unknown as Paise)} to ${formatINR(last as unknown as Paise)}.`} />
          ) : (
            <div className="h-[clamp(260px,42vw,420px)] animate-pulse bg-surface" />
          )}
        </div>
        {hist ? (
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-muted hover:text-ink">Show this data as a table</summary>
            <div className="mt-3 max-h-80 overflow-y-auto">
              <table className="num w-full max-w-md">
                <thead className="text-muted"><tr><th scope="col" className="py-1 text-left font-normal">{range === "1D" ? "Time" : "Date"}</th><th scope="col" className="py-1 text-right font-normal">₹ per gram</th></tr></thead>
                <tbody>
                  {[...hist].reverse().slice(0, 60).map((p) => (
                    <tr key={p.t} className="border-t border-hairline">
                      <td className="py-1">{range === "1D" ? `${timeIST(p.t)} IST` : p.t}</td>
                      <td className="py-1 text-right">{formatRate(p.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ) : null}
        <p className="mt-3 text-xs text-muted">
          Chart by <a className="link" href="https://www.tradingview.com/" rel="noopener">TradingView</a> lightweight-charts.
        </p>
      </section>
    </>
  );
}
