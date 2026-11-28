"use client";
/**
 * Quick view: the piece, its live price and the four lines of its breakup, without leaving the
 * grid. The numbers are the same quote the product page and checkout use.
 */
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Heart, X } from "lucide-react";
import { useRpc } from "@/api/hooks";
import { primaryVariant } from "@/core/domain/catalog";
import { formatGrams, formatINR, formatRate } from "@/core/domain/format";
import { PURITIES } from "@/core/domain/metal";
import type { Paise } from "@/core/domain/units";
import { bag } from "@/features/bag/store";
import { useShelf, wishlist } from "@/features/shelf/store";
import { cn } from "@/lib/cn";
import { quickView, useQuickView } from "./quick-view";

export function QuickView() {
  const slug = useQuickView();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (slug && !d.open) d.showModal();
    if (!slug && d.open) d.close();
  }, [slug]);
  return (
    <dialog
      ref={ref}
      onClose={() => quickView.close()}
      onClick={(e) => e.target === ref.current && quickView.close()}
      aria-label="Quick view"
      className="qv m-auto w-[min(56rem,calc(100vw-2rem))] max-w-none rounded-xs bg-bg p-0 text-ink shadow-soft backdrop:bg-kajal/45"
    >
      {slug ? <Body slug={slug} /> : null}
    </dialog>
  );
}

function Body({ slug }: { slug: string }) {
  const p = useRpc("catalog.product", { slug });
  const product = p.data?.product;
  const [variantId, setVariantId] = useState<string>();
  const v = product
    ? (product.variants.find((x) => x.id === variantId) ?? primaryVariant(product))
    : undefined;
  const q = useRpc(
    "pricing.quote",
    { productId: product?.id ?? "", variantId: v?.id ?? "", qty: 1 },
    { enabled: !!v },
  );
  const saved = useShelf(wishlist).includes(product?.id ?? "");
  const b = q.data?.breakup;
  const stones = b ? b.taxable.stones + b.taxable.other : 0;
  return (
    <div className="grid sm:grid-cols-[1fr_1.05fr]">
      <div className="relative aspect-square bg-surface sm:aspect-auto">
        {product ? (
          product.images?.[0] ? (
            <Image
              src={product.images[0].src}
              alt={product.images[0].alt}
              fill
              sizes="(min-width:640px) 28rem, 100vw"
              className="object-cover"
            />
          ) : (
            <Image
              src={`/renders/${product.id}.webp`}
              alt={`${product.name}, ${v ? PURITIES[v.purity].label : ""}`}
              fill
              sizes="(min-width:640px) 28rem, 100vw"
              className="object-contain p-[10%]"
            />
          )
        ) : null}
      </div>
      <div className="flex min-h-[26rem] flex-col p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            {product ? (
              <>
                <p className="text-sm text-muted">
                  {p.data?.category.title} · {p.data?.collections.map((c) => c.name).join(", ")}
                </p>
                <h2 className="mt-1 font-display text-h3">{product.name}</h2>
                <p className="mt-1 text-sm text-muted">{product.tagline}</p>
              </>
            ) : (
              <div className="h-16 w-56 animate-pulse bg-surface" />
            )}
          </div>
          <button
            onClick={() => quickView.close()}
            className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-full hover:bg-surface"
            aria-label="Close quick view"
          >
            <X className="size-4" />
          </button>
        </div>

        {product && product.variants.length > 1 ? (
          <div className="mt-5 flex flex-wrap gap-2" role="radiogroup" aria-label="Variant">
            {product.variants.map((x) => (
              <button
                key={x.id}
                role="radio"
                aria-checked={x.id === v?.id}
                onClick={() => setVariantId(x.id)}
                className={cn(
                  "num h-9 rounded-xs border px-3 text-sm",
                  x.id === v?.id
                    ? "border-ink bg-ink text-bg"
                    : "border-hairline-strong hover:border-ink",
                )}
              >
                {x.size ? `Size ${x.size}` : PURITIES[x.purity].label}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-6">
          <p className="num text-[1.75rem] leading-none font-medium tracking-[-0.01em]">
            {b ? formatINR(b.total) : "—"}
          </p>
          <p className="mt-1 text-sm text-muted">
            incl. 3% GST
            {b ? ` · at ${formatRate(b.rate)} (${PURITIES[b.purity].label}), simulated` : ""}
          </p>
        </div>
        {b && v ? (
          <dl className="num mt-5 space-y-1.5 border-t border-hairline pt-4 text-sm">
            <Row
              k={`Metal · ${formatGrams(v.netWeight)} net × ${formatRate(b.rate)}`}
              v={b.taxable.metal}
            />
            <Row k={`Making${b.discounts.length ? " (after offer)" : ""}`} v={b.taxable.making} />
            {stones ? (
              <Row k="Stones, hallmarking and certification" v={stones as Paise} />
            ) : (
              <Row k="Hallmarking" v={b.taxable.other} />
            )}
            <Row k="GST" v={b.taxTotal} />
          </dl>
        ) : null}

        <div className="mt-auto flex flex-wrap gap-2 pt-6">
          <button
            className="btn btn-primary flex-1"
            disabled={!product || !v || (!v.stock && !v.madeToOrder)}
            onClick={() => {
              if (!product || !v) return;
              bag.add({
                productId: product.id,
                variantId: v.id,
                name: product.name,
                slug: product.slug,
                detail: `${PURITIES[v.purity].label}${v.size ? ` · size ${v.size}` : ""}`,
                ...(q.data ? { quoteId: q.data.id } : {}),
              });
              quickView.close();
            }}
          >
            {v && !v.stock && !v.madeToOrder ? "Sold out" : "Add to bag"}
          </button>
          <button
            className="btn btn-secondary"
            aria-pressed={saved}
            onClick={() => product && wishlist.toggle(product.id)}
            aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
          >
            <Heart className={cn("size-4", saved && "fill-kumkum text-kumkum")} />
          </button>
          <Link
            href={`/p/${slug}`}
            onClick={() => quickView.close()}
            className="btn btn-secondary w-full"
          >
            Full details and price breakup <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}

const Row = ({ k, v }: { k: string; v: Paise }) => (
  <div className="flex justify-between gap-4">
    <dt className="text-muted">{k}</dt>
    <dd>{formatINR(v)}</dd>
  </div>
);
