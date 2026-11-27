"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { useRpc } from "@/api/hooks";
import type { Product, Variant } from "@/core/domain/catalog";
import { formatINR } from "@/core/domain/format";
import { PURITIES } from "@/core/domain/metal";
import type { Paise } from "@/core/domain/units";
import type { Quote } from "@/core/use-cases/pricing";
import { bag } from "@/features/bag/store";
import { PriceStory } from "@/features/pricing/PriceStory";
import { cn } from "@/lib/cn";
import { Rolling } from "@/ui/Rolling";

export interface StoryPiece {
  product: Pick<Product, "id" | "slug" | "name" | "making" | "model" | "tagline">;
  variant: Pick<Variant, "id" | "purity" | "colour" | "netWeight" | "stones" | "size">;
  quote?: Quote | undefined;
}

export function HomeStory({ pieces }: { pieces: StoryPiece[] }) {
  const [i, setI] = useState(0);
  const piece = pieces[i]!;
  const { product, variant } = piece;
  const { data: quote } = useRpc(
    "pricing.quote",
    { productId: product.id, variantId: variant.id, qty: 1 },
    { refetchInterval: 60_000, ...(piece.quote ? { initialData: piece.quote } : {}) },
  );
  const detail = `${PURITIES[variant.purity].label}${variant.colour ? ` ${variant.colour}` : ""}${variant.size ? ` · size ${variant.size}` : ""}`;
  const price = quote ? <Rolling value={quote.breakup.total} format={(v) => formatINR(v as Paise)} /> : "—";
  const add = () => bag.add({ productId: product.id, variantId: variant.id, name: product.name, slug: product.slug, detail });

  const pick = (
    <div role="radiogroup" aria-label="Piece on the stage" className="flex flex-wrap gap-2">
      {pieces.map((p, k) => (
        <button
          key={p.product.id}
          role="radio"
          aria-checked={k === i}
          onClick={() => setI(k)}
          className={cn("h-9 rounded-full border px-3 text-sm transition-colors", k === i ? "border-ink bg-ink text-bg" : "border-hairline-strong hover:border-ink")}
        >
          {p.product.name.replace(/ (ring|jhumkas|bangles|necklace)$/i, "")}
        </button>
      ))}
    </div>
  );

  return (
    <PriceStory
      key={product.id}
      breakup={quote?.breakup}
      product={product}
      variant={variant}
      metalWord={PURITIES[variant.purity].metal}
      label={`${product.name} in ${detail}, shown in 3D and taken apart into the parts of its price.`}
      intro={
        <>
          <h1 className="font-display text-[clamp(2.25rem,1.6rem+2.6vw,3.75rem)] leading-[1.04] tracking-[-0.01em]">Nothing hidden but the clasp.</h1>
          <p className="mt-4 hidden max-w-[30rem] text-body-l text-muted sm:block">
            Every Swarna price is built in front of you, from the metal at today&apos;s rate to the last rupee of tax.
          </p>
          <p className="mt-5 text-sm text-muted sm:mt-8">
            {product.name}, {detail}
          </p>
          <p className="num mt-1 text-[2rem] font-medium leading-none tracking-[-0.02em]">{price}</p>
        </>
      }
      aside={
        <div className="rounded-xs border border-hairline bg-bg/90 p-6 shadow-soft">
          <p className="text-sm text-muted">On the stage</p>
          <div className="mt-3">{pick}</div>
          <p className="mt-5 font-medium">{product.name}</p>
          <p className="text-sm text-muted">{product.tagline}</p>
          <div className="mt-5 flex gap-2">
            <button className="btn btn-primary flex-1" onClick={add}>Add to bag</button>
            <Link href={`/p/${product.slug}`} className="btn btn-secondary" aria-label={`View ${product.name}`}>
              View <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      }
      finale={
        <div className="flex gap-2">
          <button className="btn btn-primary flex-1" onClick={add}>Add to bag</button>
          <Link href={`/p/${product.slug}`} className="btn btn-secondary">View this piece</Link>
        </div>
      }
    />
  );
}
