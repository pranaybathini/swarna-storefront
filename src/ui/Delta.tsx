import { formatINR } from "@/core/domain/format";
import type { Paise } from "@/core/domain/units";
import { cn } from "@/lib/cn";

/**
 * A rate movement, neutral by design (OJS-H2, OJS-A1): a drawn triangle, a sign and text —
 * never colour alone, never green-good/red-bad.
 */
export function Delta({
  value,
  className,
  suffix = "",
}: {
  value: Paise;
  className?: string;
  suffix?: string;
}) {
  const dir = value > 0 ? "up" : value < 0 ? "down" : "flat";
  return (
    <span
      suppressHydrationWarning
      className={cn("num inline-flex items-center gap-1 text-muted", className)}
    >
      {dir === "flat" ? (
        <svg viewBox="0 0 8 8" className="size-2" aria-hidden>
          <rect x="1" y="3.4" width="6" height="1.2" fill="currentColor" />
        </svg>
      ) : (
        <svg viewBox="0 0 8 8" className={cn("size-2", dir === "down" && "rotate-180")} aria-hidden>
          <path d="M4 1.2 7.2 6.6H.8z" fill="currentColor" />
        </svg>
      )}
      <span suppressHydrationWarning className="sr-only">
        {dir === "up" ? "up" : dir === "down" ? "down" : "unchanged"}
      </span>
      {formatINR(Math.abs(value) as Paise)}
      {suffix}
    </span>
  );
}
