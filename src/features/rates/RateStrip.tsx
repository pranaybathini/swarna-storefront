"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useRpc } from "@/api/hooks";
import type { ProcOutput } from "@/core/api/procedures";
import { formatRate } from "@/core/domain/format";
import type { Purity } from "@/core/domain/metal";
import type { Paise } from "@/core/domain/units";
import { useMounted } from "@/lib/use-mounted";
import { Delta } from "@/ui/Delta";

const SHOWN: { code: Purity; label: string }[] = [
  { code: "24K", label: "24K" },
  { code: "22K", label: "22K" },
  { code: "18K", label: "18K" },
  { code: "S999", label: "Silver" },
  { code: "PT950", label: "Platinum" },
];

import { sourceLabel, timeIST } from "./labels";
export { sourceLabel, timeIST };

/** The daily rate board, always visible (OJS-P2: purity, unit, time, source). `trailing` sits at the far end. */
export function RateStrip({
  initial,
  trailing,
}: {
  initial?: ProcOutput<"rates.current"> | undefined;
  trailing?: ReactNode;
}) {
  const mounted = useMounted();
  const { data: live } = useRpc(
    "rates.current",
    {},
    { refetchInterval: 60_000, ...(initial ? { initialData: initial } : {}) },
  );
  const data = mounted ? live : undefined;
  return (
    <div className="border-b border-hairline bg-surface text-[0.75rem] overflow-hidden">
      <div className="mx-auto flex h-9 max-w-[1320px] items-center gap-4 overflow-hidden px-4 sm:px-6">
        {data ? (
          <Link
            href="/rates"
            className="relative flex min-w-0 flex-1 items-center gap-5 overflow-x-auto whitespace-nowrap [scrollbar-width:none]"
            aria-label="Today's metal rates, per gram. Open rate charts."
          >
            <span className="flex shrink-0 items-center gap-1.5 text-muted">
              <span aria-hidden className="live-dot size-1.5 rounded-full bg-accent" />
              <span className="num" suppressHydrationWarning>
                {timeIST(data.current.at)}
              </span>
              <span className="hidden sm:inline">IST · {sourceLabel(data.current.source)}</span>
            </span>
            {SHOWN.map(({ code, label }) => (
              <span key={code} className="flex items-baseline gap-1.5">
                <span className="text-muted">{label}</span>
                <span className="num font-medium" suppressHydrationWarning>
                  {formatRate(data.current.board[code])}
                </span>
                <Delta
                  value={(data.current.board[code] - data.previous[code]) as Paise}
                  className="text-[0.6875rem]"
                />
              </span>
            ))}
          </Link>
        ) : (
          <span className="flex-1" />
        )}
        {trailing ? <div className="shrink-0">{trailing}</div> : null}
      </div>
    </div>
  );
}
