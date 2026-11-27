"use client";
import Link from "next/link";
import { useCallback, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRpc } from "@/api/hooks";
import type { Product, Variant } from "@/core/domain/catalog";
import { formatGrams } from "@/core/domain/format";
import { PURITIES } from "@/core/domain/metal";
import type { Quote } from "@/core/use-cases/pricing";
import { bag } from "@/features/bag/store";
import { Ledger } from "@/features/pricing/Ledger";
import { ScaleScene } from "@/features/viewer/scale";
import { cn } from "@/lib/cn";
import { Rolling } from "@/ui/Rolling";

export interface ScalePiece {
  product: Pick<Product, "id" | "slug" | "name" | "making" | "model" | "tagline">;
  variant: Pick<Variant, "id" | "purity" | "colour" | "netWeight" | "grossWeight" | "stones" | "size">;
  quote?: Quote | undefined;
}

export function ScaleHero({ pieces }: { pieces: ScalePiece[] }) {
  const [i, setI] = useState(0);
  const piece = pieces[i]!;
  const { product, variant } = piece;
  const { data: quote } = useRpc(
    "pricing.quote",
    { productId: product.id, variantId: variant.id, qty: 1 },
    { refetchInterval: 60_000, ...(piece.quote ? { initialData: piece.quote } : {}) },
  );
  const go = useCallback((d: number) => setI((x) => (x + d + pieces.length) % pieces.length), [pieces.length]);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") go(1);
    if (e.key === "ArrowLeft") go(-1);
  };
  const detail = `${PURITIES[variant.purity].label}${variant.colour ? ` ${variant.colour}` : ""}${variant.size ? ` · size ${variant.size}` : ""}`;

  return (
    <section aria-labelledby="hero-title" className="mx-auto grid max-w-[1320px] gap-x-12 gap-y-6 px-4 pt-6 pb-16 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr] lg:pt-10">
      <div className="lg:order-1">
        <h1 id="hero-title" className="font-display text-[clamp(2.5rem,1.7rem+3vw,4rem)] leading-[1.04] tracking-[-0.01em]">
          Nothing hidden
          <br />
          but the clasp.
        </h1>
        <p className="mt-4 max-w-[34rem] text-body-l text-muted">
          Every price is weighed in front of you: metal at today&apos;s rate, making, stones and tax, line by line.
        </p>
      </div>

      {/* The bench: a 3D piece on the scale */}
      <div className="lg:order-2 lg:row-span-2">
        <div className="jaali relative aspect-square overflow-hidden bg-surface sm:aspect-[5/4] lg:aspect-auto lg:h-[min(660px,calc(100dvh-12rem))]">
          <ScaleScene recipe={product.model} purity={variant.purity} colour={variant.colour} weightKey={product.id} label={`${product.name} resting on a jeweller's balance pan`} />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between p-4 text-sm sm:p-6">
            <span className="text-muted">On the scale</span>
            <span className="num text-right">
              <span className="block text-h3 leading-none">
                <Rolling value={variant.netWeight} format={(v) => formatGrams(v as never)} />
              </span>
              <span className="text-muted">net metal · {formatGrams(variant.grossWeight)} gross</span>
            </span>
          </div>
          <div
            className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 border-t border-hairline bg-surface/85 p-2 backdrop-blur-[6px] sm:p-3"
            role="group"
            aria-label="Choose a piece to weigh"
            onKeyDown={onKey}
          >
            <button onClick={() => go(-1)} className="grid size-11 place-items-center rounded-xs hover:bg-bg" aria-label="Previous piece">
              <ChevronLeft className="size-5" />
            </button>
            <div className="min-w-0 text-center" aria-live="polite">
              <p className="truncate font-medium">{product.name}</p>
              <p className="truncate text-sm text-muted">{detail}</p>
            </div>
            <button onClick={() => go(1)} className="grid size-11 place-items-center rounded-xs hover:bg-bg" aria-label="Next piece">
              <ChevronRight className="size-5" />
            </button>
          </div>
        </div>
        <ol className="mt-3 flex justify-center gap-2" aria-label="Pieces">
          {pieces.map((p, j) => (
            <li key={p.product.id}>
              <button
                onClick={() => setI(j)}
                aria-label={p.product.name}
                aria-current={j === i}
                className={cn("block h-1 w-8 rounded-xs transition-colors", j === i ? "bg-ink" : "bg-hairline-strong hover:bg-muted")}
              />
            </li>
          ))}
        </ol>
      </div>

      <div className="lg:order-3">
        {quote ? (
          <Ledger breakup={quote.breakup} product={product} variant={variant} stagger compact animKey={product.id} />
        ) : (
          <div className="h-80 animate-pulse bg-surface" />
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            className="btn btn-primary"
            onClick={() => bag.add({ productId: product.id, variantId: variant.id, name: product.name, slug: product.slug, detail })}
          >
            Add to bag
          </button>
          <Link href={`/p/${product.slug}`} className="btn btn-secondary">
            View this piece
          </Link>
        </div>
        {quote ? (
          <p className="mt-4 text-sm text-muted">
            Rate from the {quote.breakup.rateAt ? new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date(quote.breakup.rateAt)) : ""} IST board.{" "}
            <Link href="/rates" className="link">See how rates moved</Link>
          </p>
        ) : null}
      </div>
    </section>
  );
}
