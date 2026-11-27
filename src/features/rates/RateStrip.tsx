"use client";
import Link from "next/link";
import { useRpc } from "@/api/hooks";
import type { ProcOutput } from "@/core/api/procedures";
import { formatRate } from "@/core/domain/format";
import type { Purity } from "@/core/domain/metal";
import type { Paise } from "@/core/domain/units";
import { Delta } from "@/ui/Delta";

const SHOWN: { code: Purity; label: string }[] = [
  { code: "24K", label: "24K" },
  { code: "22K", label: "22K" },
  { code: "18K", label: "18K" },
  { code: "S999", label: "Silver" },
  { code: "PT950", label: "Platinum" },
];

export const timeIST = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date(iso));

export const sourceLabel = (s: string) => (s === "board" ? "Board rate" : s === "feed" ? "Market feed" : "Simulated");

/** The daily rate board, always visible (OJS-P2: purity, unit, time, source). */
export function RateStrip({ initial }: { initial?: ProcOutput<"rates.current"> | undefined }) {
  const { data } = useRpc("rates.current", {}, { refetchInterval: 60_000, ...(initial ? { initialData: initial } : {}) });
  if (!data) return <div className="h-9 border-b border-hairline bg-surface" aria-hidden />;
  const { current, previous } = data;
  return (
    <div className="border-b border-hairline bg-surface text-[0.8125rem]">
      <div className="mx-auto flex h-9 max-w-[1320px] items-center gap-6 overflow-x-auto px-4 whitespace-nowrap sm:px-6 [scrollbar-width:none]">
        <Link href="/rates" className="flex items-center gap-6 hover:text-ink" aria-label="Today's metal rates, per gram. Open rate charts.">
          {SHOWN.map(({ code, label }) => (
            <span key={code} className="flex items-baseline gap-1.5">
              <span className="text-muted">{label}</span>
              <span className="num font-medium">{formatRate(current.board[code])}</span>
              <Delta value={(current.board[code] - previous[code]) as Paise} className="text-[0.75rem]" />
            </span>
          ))}
        </Link>
        <span className="ml-auto pl-4 text-muted">
          <span className="num">{timeIST(current.at)} IST</span> · {sourceLabel(current.source)}
        </span>
      </div>
    </div>
  );
}
