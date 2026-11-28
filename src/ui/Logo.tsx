import { cn } from "@/lib/cn";

/** Monogram: an S inside an eight-facet bezel (brand guidelines §3). */
export function Monogram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-8", className)} aria-hidden>
      <path
        d="M12 2h16l10 10v16L28 38H12L2 28V12z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M14.5 5.5h11l9 9v11l-9 9h-11l-9-9v-11z"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="0.8"
      />
      <text
        x="20"
        y="27.2"
        textAnchor="middle"
        fontFamily="var(--font-bodoni)"
        fontSize="21"
        fill="currentColor"
      >
        S
      </text>
    </svg>
  );
}

/** Wordmark set in the display serif. With `tagline`, the quiet stacked lockup used in the header. */
export function Wordmark({
  className,
  tagline = false,
}: {
  className?: string;
  tagline?: boolean;
}) {
  if (tagline)
    return (
      <span className={cn("flex flex-col leading-none", className)}>
        <span aria-hidden className="font-display text-[1.6rem] tracking-[0.2em]">
          SWARNA
        </span>
        <span
          aria-hidden
          className="mt-1.5 hidden text-[0.5625rem] font-medium tracking-[0.3em] text-muted uppercase sm:block"
        >
          Fine jewellery · priced in the open
        </span>
        <span className="sr-only">Swarna</span>
      </span>
    );
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5 font-display text-[1.375rem] leading-none tracking-[0.08em]",
        className,
      )}
    >
      <Monogram className="size-7" />
      <span aria-hidden>SWARNA</span>
      <span className="sr-only">Swarna</span>
    </span>
  );
}
