import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import type { ProductCard as Card } from "@/core/use-cases/catalog";
import { formatGrams, formatINR } from "@/core/domain/format";
import { PURITIES } from "@/core/domain/metal";
import { cn } from "@/lib/cn";

export function ProductCard({ card, priority = false, className }: { card: Card; priority?: boolean; className?: string }) {
  return (
    <Link href={`/p/${card.slug}`} className={cn("group block focus-visible:outline-offset-4", className)}>
      <div className="relative aspect-[4/5] overflow-hidden bg-surface">
        <ViewTransition name={`piece-${card.id}`} share="morph" default="none">
          <div className="absolute inset-0">
        <Image
          src={`/renders/${card.id}.webp`}
          alt={`${card.name}, ${PURITIES[card.purity].label}${card.colour ? ` ${card.colour} gold` : ""}`}
          fill
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
          loading={priority ? "eager" : "lazy"}
          className="object-contain p-[9%] transition-transform duration-[480ms] ease-[var(--ease-settle)] group-hover:scale-[1.035]"
        />
          </div>
        </ViewTransition>
        {card.isNew || card.madeToOrder ? (
          <span className="micro absolute top-3 left-3 bg-bg px-1.5 py-0.5 text-ink">{card.madeToOrder ? "Made to order" : "New"}</span>
        ) : null}
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate">{card.name}</h3>
          <p className="num mt-0.5 text-sm text-muted">
            {PURITIES[card.purity].label} · {formatGrams(card.netWeight)}
          </p>
        </div>
        <p className="num shrink-0 text-right">{formatINR(card.price)}</p>
      </div>
    </Link>
  );
}
