import { cn } from "@/lib/cn";

/** Monogram: an S inside an eight-facet bezel (brand guidelines §3). */
export function Monogram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-8", className)} aria-hidden>
      <path d="M12 2h16l10 10v16L28 38H12L2 28V12z" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M14.5 5.5h11l9 9v11l-9 9h-11l-9-9v-11z" fill="none" stroke="var(--accent)" strokeWidth="0.8" />
      <text x="20" y="27.2" textAnchor="middle" fontFamily="var(--font-bodoni)" fontSize="21" fill="currentColor">
        S
      </text>
    </svg>
  );
}

/** Wordmark with the faceted A crossbars, set in the display serif. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-display text-[1.375rem] leading-none tracking-[0.08em]", className)}>
      <Monogram className="size-7" />
      <span aria-hidden>SWARNA</span>
      <span className="sr-only">Swarna</span>
    </span>
  );
}
