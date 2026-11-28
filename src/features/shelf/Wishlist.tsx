"use client";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useRpc } from "@/api/hooks";
import { ProductCard } from "@/features/catalog/ProductCard";
import { recent, useShelf, wishlist } from "./store";

/** Saved pieces, priced live. Ids only live in this browser; prices are read fresh. */
export function Wishlist() {
  const ids = useShelf(wishlist);
  const seen = useShelf(recent);
  const all = useRpc("catalog.list", { pageSize: 48 });
  const page2 = useRpc(
    "catalog.list",
    { pageSize: 48, page: 2 },
    { enabled: (all.data?.total ?? 0) > 48 },
  );
  const items = [...(all.data?.items ?? []), ...(page2.data?.items ?? [])];
  const saved = ids.map((id) => items.find((c) => c.id === id)).filter((c) => !!c);
  const recently = seen
    .filter((id) => !ids.includes(id))
    .map((id) => items.find((c) => c.id === id))
    .filter((c) => !!c)
    .slice(0, 4);
  return (
    <div className="mx-auto max-w-[1320px] px-4 pt-12 pb-24 sm:px-6 lg:pt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-display-l">Wishlist</h1>
          <p className="mt-2 text-muted">
            {ids.length
              ? `${ids.length} saved ${ids.length === 1 ? "piece" : "pieces"}, priced at today's rate.`
              : "Pieces you save appear here, priced live."}
          </p>
        </div>
        {ids.length ? (
          <button className="link text-sm text-muted" onClick={() => wishlist.clear()}>
            Clear the list
          </button>
        ) : null}
      </div>
      {!all.data ? (
        <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="aspect-[4/5] animate-pulse bg-surface" />
          ))}
        </div>
      ) : saved.length ? (
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
          {saved.map((c) => (
            <li key={c.id}>
              <ProductCard card={c} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-10 grid place-items-center border border-dashed border-hairline-strong px-6 py-20 text-center">
          <Heart className="size-6 text-muted" strokeWidth={1.4} aria-hidden />
          <p className="mt-4 font-display text-h3">Nothing saved yet</p>
          <p className="mt-2 max-w-[40ch] text-muted">
            Tap the heart on any piece to keep it here. Saved pieces stay in this browser and are
            re-priced every time you look.
          </p>
          <Link href="/jewellery" className="btn btn-primary mt-6">
            Browse jewellery
          </Link>
        </div>
      )}
      {recently.length ? (
        <section aria-labelledby="recent-title" className="mt-20 border-t border-hairline pt-12">
          <h2 id="recent-title" className="font-display text-h3">
            Recently viewed
          </h2>
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
            {recently.map((c) => (
              <li key={c.id}>
                <ProductCard card={c} morph={false} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
