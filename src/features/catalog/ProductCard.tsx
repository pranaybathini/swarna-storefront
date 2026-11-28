"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, ViewTransition } from "react";
import { Eye, Heart } from "lucide-react";
import type { ProductCard as Card } from "@/core/use-cases/catalog";
import { formatGrams, formatINR } from "@/core/domain/format";
import { PURITIES } from "@/core/domain/metal";
import { quickView } from "@/features/catalog/quick-view";
import { useShelf, wishlist } from "@/features/shelf/store";
import { cn } from "@/lib/cn";

export function badgesFor(card: Card, hideNew = false): { label: string; tone: "ink" | "plain" }[] {
  const out: { label: string; tone: "ink" | "plain" }[] = [];
  if (!card.inStock && !card.madeToOrder) out.push({ label: "Sold out", tone: "plain" });
  else if (card.madeToOrder) out.push({ label: "Made to order", tone: "plain" });
  if (card.isNew && !hideNew) out.push({ label: "New", tone: "ink" });
  if (card.labGrown) out.push({ label: "Lab-grown diamond", tone: "plain" });
  return out.slice(0, 2);
}

/**
 * The product card. The whole card is one link; the wishlist and quick-view controls sit beside
 * it (never nested inside the link). On hover the render turns to a second camera angle.
 * `morph` names the image for the card-to-product View Transition: only one card per page may
 * carry a given name, so rails that repeat products pass `morph={false}`.
 */
export function ProductCard({
  card,
  priority = false,
  className,
  morph = true,
  tone = "light",
  sizes,
  hideNew = false,
}: {
  card: Card;
  priority?: boolean;
  className?: string;
  morph?: boolean;
  tone?: "light" | "dark";
  sizes?: string;
  hideNew?: boolean;
}) {
  const saved = useShelf(wishlist).includes(card.id);
  const [alt, setAlt] = useState(true);
  const label = `${card.name}, ${PURITIES[card.purity].label}${card.colour ? ` ${card.colour} gold` : ""}`;
  const img = card.photo ? (
    <div className="absolute inset-0">
      <Image
        src={card.photo.src}
        alt={label}
        fill
        sizes={sizes ?? "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"}
        loading={priority ? "eager" : "lazy"}
        className="object-cover transition-transform duration-[480ms] ease-[var(--ease-settle)] group-hover:scale-[1.04]"
      />
    </div>
  ) : (
    <div className="absolute inset-0">
      <Image
        src={`/renders/${card.id}.webp`}
        alt={label}
        fill
        sizes={sizes ?? "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"}
        loading={priority ? "eager" : "lazy"}
        className={cn(
          "object-contain p-[9%] transition-[opacity,scale] duration-[480ms] ease-[var(--ease-settle)]",
          alt && "group-hover:opacity-0",
          "group-hover:scale-[1.03]",
        )}
      />
      {alt ? (
        <Image
          src={`/renders/${card.id}-side.webp`}
          alt=""
          aria-hidden
          fill
          sizes={sizes ?? "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"}
          loading="lazy"
          onError={() => setAlt(false)}
          className="object-contain p-[9%] opacity-0 transition-opacity duration-[480ms] ease-[var(--ease-settle)] group-hover:opacity-100"
        />
      ) : null}
    </div>
  );
  return (
    <div className={cn("group relative", className)}>
      <Link href={`/p/${card.slug}`} className="block focus-visible:outline-offset-4">
        <div
          className={cn(
            "relative aspect-[4/5] overflow-hidden",
            tone === "dark"
              ? "bg-[radial-gradient(120%_90%_at_50%_35%,#3b3229,#1e1a16)]"
              : "bg-surface",
          )}
        >
          {morph ? (
            <ViewTransition name={`piece-${card.id}`} share="morph" default="none">
              {img}
            </ViewTransition>
          ) : (
            img
          )}
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {badgesFor(card, hideNew).map((b) => (
              <span
                key={b.label}
                className={cn(
                  "micro px-1.5 py-0.5",
                  b.tone === "ink" ? "bg-ink text-bg" : "bg-bg/90 text-ink",
                )}
              >
                {b.label}
              </span>
            ))}
          </div>
        </div>
        <div
          className={cn(
            "mt-3 flex items-start justify-between gap-3",
            tone === "dark" && "text-ivory",
          )}
        >
          <div className="min-w-0">
            <h3 className="truncate">{card.name}</h3>
            <p
              className={cn("num mt-0.5 text-sm", tone === "dark" ? "text-ivory/65" : "text-muted")}
            >
              {PURITIES[card.purity].label} · {formatGrams(card.netWeight)}
            </p>
          </div>
          <p className="num shrink-0 text-right">{formatINR(card.price)}</p>
        </div>
      </Link>
      <div className="absolute top-2 right-2 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => wishlist.toggle(card.id)}
          aria-pressed={saved}
          aria-label={
            saved ? `Remove ${card.name} from your wishlist` : `Save ${card.name} to your wishlist`
          }
          className="grid size-9 place-items-center rounded-full bg-bg/85 text-ink backdrop-blur-sm transition-colors hover:bg-bg"
        >
          <Heart
            className={cn(
              "size-[1.05rem] transition-[fill,color] duration-[240ms]",
              saved ? "fill-kumkum text-kumkum" : "fill-transparent",
            )}
            strokeWidth={1.6}
          />
        </button>
        <button
          type="button"
          onClick={() => quickView.open(card.slug)}
          aria-label={`Quick view: ${card.name}`}
          className="grid size-9 place-items-center rounded-full bg-bg/85 text-ink opacity-100 backdrop-blur-sm transition-[opacity,background-color] hover:bg-bg [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100"
        >
          <Eye className="size-[1.05rem]" strokeWidth={1.6} />
        </button>
      </div>
    </div>
  );
}
