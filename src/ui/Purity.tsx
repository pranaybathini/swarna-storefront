import { PURITIES, type GoldColour, type Purity } from "@/core/domain/metal";
import { cn } from "@/lib/cn";

/** OJS-W2: karat and fineness, always together. */
export function PurityBadge({ purity, colour, className }: { purity: Purity; colour?: GoldColour | undefined; className?: string }) {
  const label = PURITIES[purity].label;
  return (
    <span className={cn("micro num inline-flex items-center rounded-xs bg-surface px-1.5 py-0.5 text-ink", className)}>
      {label}
      {colour && PURITIES[purity].metal === "gold" ? <span className="ml-1.5 text-muted normal-case tracking-normal">{colour}</span> : null}
    </span>
  );
}
