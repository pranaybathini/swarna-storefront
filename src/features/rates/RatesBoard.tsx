"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useRpc } from "@/api/hooks";
import type { ProcOutput } from "@/core/api/procedures";
import { formatINR, formatRate } from "@/core/domain/format";
import { PURITIES, PURITY_CODES, type Metal, type Purity } from "@/core/domain/metal";
import type { Range } from "@/core/schemas";
import { perGram, type Paise } from "@/core/domain/units";
import { cn } from "@/lib/cn";
import { useMounted } from "@/lib/use-mounted";
import { Delta } from "@/ui/Delta";
import { CalendarDays } from "lucide-react";
import { sourceLabel, timeIST } from "./RateStrip";

const RateChart = dynamic(() => import("./RateChart").then((m) => m.RateChart), {
  ssr: false,
  loading: () => <div className="h-[clamp(260px,42vw,420px)] animate-pulse bg-surface" />,
});

const RANGES: Range[] = ["1D", "1W", "1M", "1Y", "5Y"];
const RANGE_LABEL: Record<Range, string> = {
  "1D": "today",
  "1W": "this week",
  "1M": "this month",
  "1Y": "this year",
  "5Y": "in five years",
};
const METALS: { id: Metal; label: string; default: Purity }[] = [
  { id: "gold", label: "Gold", default: "22K" },
  { id: "silver", label: "Silver", default: "S999" },
  { id: "platinum", label: "Platinum", default: "PT950" },
];

const dateIST = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));

/** The day's change as a pill. Neutral ink with a drawn triangle and a sign: movement is never green or red (OJS-H2). */
function DeltaPill({ value }: { value: Paise }) {
  const dir = value > 0 ? "up" : value < 0 ? "down" : "flat";
  return (
    <span className="num inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-hairline-strong px-3 text-sm">
      {dir === "flat" ? (
        <svg viewBox="0 0 8 8" className="size-2" aria-hidden>
          <rect x="1" y="3.4" width="6" height="1.2" fill="currentColor" />
        </svg>
      ) : (
        <svg viewBox="0 0 8 8" className={cn("size-2", dir === "down" && "rotate-180")} aria-hidden>
          <path d="M4 1.2 7.2 6.6H.8z" fill="currentColor" />
        </svg>
      )}
      <span className="sr-only">{dir === "up" ? "up" : dir === "down" ? "down" : "unchanged"}</span>
      {dir === "flat"
        ? "0"
        : `${dir === "up" ? "+" : "−"}${Math.round(Math.abs(value) / 100).toLocaleString("en-IN")}`}
    </span>
  );
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  render,
}: {
  label: string;
  options: T[];
  value: T;
  onChange: (v: T) => void;
  render?: (v: T) => string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex rounded-xs border border-hairline-strong p-0.5"
    >
      {options.map((o) => (
        <button
          key={o}
          role="radio"
          aria-checked={o === value}
          onClick={() => onChange(o)}
          className={cn(
            "num h-9 min-w-11 rounded-[1px] px-3 text-sm transition-colors",
            o === value ? "bg-ink text-bg" : "text-muted hover:text-ink",
          )}
        >
          {render ? render(o) : o}
        </button>
      ))}
    </div>
  );
}

export function RatesBoard({ initial }: { initial?: ProcOutput<"rates.current"> | undefined }) {
  const mounted = useMounted();
  const { data: liveRates } = useRpc(
    "rates.current",
    {},
    { refetchInterval: 60_000, ...(initial ? { initialData: initial } : {}) },
  );
  const rates = mounted ? liveRates : undefined;
  const [metal, setMetal] = useState<Metal>("gold");
  const [purity, setPurity] = useState<Purity>("22K");
  const [range, setRange] = useState<Range>("1M");
  const { data: hist, isError } = useRpc(
    "rates.history",
    { purity, range },
    { refetchInterval: range === "1D" ? 60_000 : false, placeholderData: (p) => p },
  );

  const first = hist?.[0]?.value ?? perGram(0);
  const last = hist?.at(-1)?.value ?? perGram(0);
  const change = last - first;
  const pct = first ? (change / first) * 100 : 0;
  const purities = PURITY_CODES.filter((p) => PURITIES[p].metal === metal);
  const pickMetal = (m: Metal) => {
    setMetal(m);
    setPurity(METALS.find((x) => x.id === m)!.default);
  };

  return (
    <>
      <section aria-labelledby="board" className="mt-10">
        <h2 id="board" className="sr-only">
          Today&apos;s board
        </h2>
        <div className="rounded-sm border border-hairline bg-surface p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-3">
            <p className="num inline-flex h-11 items-center gap-2.5 rounded-xs border border-hairline-strong px-4 text-[0.9375rem] font-medium">
              <CalendarDays
                className="size-[1.1rem] text-accent-text"
                strokeWidth={1.6}
                aria-hidden
              />
              {rates ? dateIST(rates.current.at) : "—"}
            </p>
            <div
              role="tablist"
              aria-label="Metal"
              className="inline-flex rounded-xs border border-hairline-strong p-1"
            >
              {METALS.map((m) => (
                <button
                  key={m.id}
                  role="tab"
                  aria-selected={m.id === metal}
                  onClick={() => pickMetal(m.id)}
                  className={cn(
                    "h-9 rounded-[2px] px-4 text-[0.9375rem] font-medium transition-colors",
                    m.id === metal ? "bg-ink text-bg" : "text-muted hover:text-ink",
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {purities.map((p) => {
              const now = rates?.current.board[p];
              const d = (rates && now !== undefined ? now - rates.previous[p] : 0) as Paise;
              return (
                <li key={p}>
                  <button
                    onClick={() => setPurity(p)}
                    aria-pressed={p === purity}
                    className={cn(
                      "flex w-full flex-col gap-3 rounded-xs border bg-bg p-4 text-left transition-colors",
                      p === purity ? "border-ink" : "border-hairline hover:border-hairline-strong",
                    )}
                  >
                    <span className="text-sm text-muted">{PURITIES[p].label} /g</span>
                    <span className="flex items-center justify-between gap-3">
                      <span className="num text-[1.75rem] leading-none font-medium tracking-[-0.01em]">
                        {now !== undefined ? formatRate(now) : "—"}
                      </span>
                      {rates ? <DeltaPill value={d} /> : null}
                    </span>
                    <span className="num text-xs text-muted">
                      {now !== undefined ? `${formatINR((now * 10) as Paise)} per 10 g` : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        {rates ? (
          <p className="mt-3 text-sm text-muted">
            {sourceLabel(rates.current.source)} at {timeIST(rates.current.at)} IST, refreshed each
            time you visit. Change is since yesterday&apos;s close. Rates include no GST; GST is
            added to the final price of a piece, and every price on this site starts from these same
            rates.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="history" className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 id="history" className="font-display text-h3">
              {PURITIES[purity].label} per gram
            </h2>
            {hist && hist.length > 1 ? (
              <p className="mt-1 text-muted">
                <span className="num text-ink">{formatINR(last)}</span>,{" "}
                <Delta value={change as Paise} />{" "}
                <span className="num">
                  ({pct >= 0 ? "+" : "−"}
                  {Math.abs(pct).toFixed(1)}%)
                </span>{" "}
                {RANGE_LABEL[range]}
              </p>
            ) : null}
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {purities.length > 1 ? (
            <Segmented
              label="Purity"
              options={purities}
              value={purity}
              onChange={setPurity}
              render={(p) => p.replace(/^S/, "")}
            />
          ) : null}
          <div className="sm:ml-auto">
            <Segmented label="Range" options={RANGES} value={range} onChange={setRange} />
          </div>
        </div>
        <div className="mt-6">
          {isError ? (
            <p className="py-16 text-muted">
              The rate history didn&apos;t load. Try again in a moment.
            </p>
          ) : hist ? (
            <RateChart
              points={hist}
              metal={metal}
              intraday={range === "1D"}
              label={`${PURITIES[purity].label} rate per gram, ${RANGE_LABEL[range]}: from ${formatINR(first)} to ${formatINR(last)}.`}
            />
          ) : (
            <div className="h-[clamp(260px,42vw,420px)] animate-pulse bg-surface" />
          )}
        </div>
        {hist ? (
          <details className="mt-4 text-sm">
            <summary className="text-muted hover:text-ink">Show this data as a table</summary>
            <div className="mt-3 max-h-80 overflow-y-auto">
              <table className="num w-full max-w-md">
                <thead className="text-muted">
                  <tr>
                    <th scope="col" className="py-1 text-left font-normal">
                      {range === "1D" ? "Time" : "Date"}
                    </th>
                    <th scope="col" className="py-1 text-right font-normal">
                      ₹ per gram
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[...hist]
                    .reverse()
                    .slice(0, 60)
                    .map((p) => (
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
          Chart by{" "}
          <a className="link" href="https://www.tradingview.com/" rel="noopener">
            TradingView
          </a>{" "}
          lightweight-charts.
        </p>
      </section>
    </>
  );
}
