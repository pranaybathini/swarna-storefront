/** A plan drawn as its months: what you pay, and what the store adds or waives at the end. */
import type { PlanKind } from "@/core/domain/scheme";
import { cn } from "@/lib/cn";

const FLEXI = [0.45, 0.8, 0.35, 1, 0.6, 0.7, 0.5, 0.9];

export function MonthStrip({ kind, months }: { kind: PlanKind; months: number }) {
  const n = kind === "flexi" ? 8 : months;
  return (
    <div aria-hidden className="flex h-20 items-end gap-1">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex h-full min-w-0 flex-1 flex-col justify-end">
          <div
            className={cn("rounded-[1px]", kind === "weight" ? "bg-accent" : "bg-ink/80")}
            style={{
              height: `${kind === "flexi" ? FLEXI[i]! * 100 : 60}%`,
              opacity: kind === "weight" ? 0.55 + (i / n) * 0.45 : undefined,
            }}
          />
          <span className="num mt-1 text-center text-[0.625rem] text-muted">{i + 1}</span>
        </div>
      ))}
      {kind === "value" ? (
        <div className="flex h-full w-16 shrink-0 flex-col justify-end">
          <div className="grid h-[60%] place-items-center rounded-[1px] border border-dashed border-accent text-[0.6875rem] text-accent-text">
            0% making
          </div>
          <span className="mt-1 text-center text-[0.625rem] text-accent-text">then</span>
        </div>
      ) : kind === "weight" ? (
        <div className="flex h-full min-w-0 flex-1 flex-col justify-end">
          <div className="h-[60%] rounded-[1px] border border-dashed border-accent bg-accent/15" />
          <span className="num mt-1 text-center text-[0.625rem] font-medium text-accent-text">
            11
          </span>
        </div>
      ) : (
        <div className="flex h-full w-16 shrink-0 flex-col justify-end">
          <div className="grid h-full place-items-center rounded-[1px] bg-accent text-[0.6875rem] font-medium text-[var(--kajal)]">
            → grams
          </div>
          <span className="mt-1 text-center text-[0.625rem] text-accent-text">maturity</span>
        </div>
      )}
    </div>
  );
}
