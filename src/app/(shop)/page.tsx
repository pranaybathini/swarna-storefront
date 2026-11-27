import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { primaryVariant } from "@/core/domain/catalog";
import { ProductCard } from "@/features/catalog/ProductCard";
import { ScaleHero, type ScalePiece } from "@/features/home/ScaleHero";
import { serverCall } from "@/server/data";

const ON_THE_SCALE = ["kamal-ruby-cocktail-ring", "utsav-temple-jhumkas", "taara-solitaire-ring", "aangan-plain-bangles", "lakshmi-coin-5g"];

async function scalePieces(): Promise<ScalePiece[]> {
  const out: ScalePiece[] = [];
  for (const slug of ON_THE_SCALE) {
    const r = await serverCall("catalog.product", { slug });
    if (!r.ok) continue;
    const { product } = r.value;
    const variant = primaryVariant(product);
    const q = await serverCall("pricing.quote", { productId: product.id, variantId: variant.id, qty: 1 });
    out.push({ product, variant, quote: q.ok ? q.value : undefined });
  }
  return out;
}

export default async function Home() {
  const [pieces, tax, all] = await Promise.all([scalePieces(), serverCall("catalog.taxonomy", {}), serverCall("catalog.list", { pageSize: 48 })]);
  const categories = tax.ok ? tax.value.categories : [];
  const collections = tax.ok ? tax.value.collections : [];
  const cards = all.ok ? all.value.items : [];
  const cover = (categoryId: string) => cards.find((c) => c.categoryId === categoryId);
  const count = (categoryId: string) => cards.filter((c) => c.categoryId === categoryId).length;
  const chapters = await Promise.all(collections.map((c) => serverCall("catalog.list", { collection: c.slug, pageSize: 4 })));

  return (
    <>
      {pieces.length ? <ScaleHero pieces={pieces} /> : null}

      <section aria-labelledby="cat-title" className="border-t border-hairline">
        <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:py-24">
          <div className="flex items-end justify-between gap-6">
            <h2 id="cat-title" className="font-display text-display-l">Shop by piece</h2>
            <Link href="/jewellery" className="link hidden shrink-0 sm:inline">All {cards.length} designs</Link>
          </div>
          <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((c) => {
              const cv = cover(c.id);
              return (
                <li key={c.id}>
                  <Link href={`/jewellery/${c.slug}`} className="group block">
                    <div className="relative aspect-square bg-surface">
                      {cv ? (
                        <Image src={`/renders/${cv.id}.webp`} alt="" fill sizes="(min-width:1024px) 16vw, (min-width:640px) 33vw, 50vw" className="object-contain p-[14%] transition-transform duration-[480ms] ease-[var(--ease-settle)] group-hover:scale-[1.04]" />
                      ) : null}
                    </div>
                    <p className="mt-3 flex items-baseline justify-between gap-2">
                      <span className="group-hover:underline">{c.title}</span>
                      <span className="num text-sm text-muted">{count(c.id)}</span>
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section id="how-we-price" aria-labelledby="price-title" className="bg-ink text-bg">
        <div className="mx-auto grid max-w-[1320px] gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:py-28">
          <div>
            <h2 id="price-title" className="font-display text-display-l">How a Swarna price is made</h2>
            <p className="num mt-8 font-display text-h3 leading-snug text-champagne">
              net weight × today&apos;s rate
              <br />+ making + stones + hallmarking
              <br />+ GST 3% = your price
            </p>
            <p className="mt-8 max-w-[36rem] text-bg/75">
              Gold is quoted per gram and moves every day, so a fixed price tag would either overcharge you or hide something. We compute every price from its parts and show you all of them.
            </p>
          </div>
          <ul className="divide-y divide-bg/15 border-y border-bg/15 self-start">
            {[
              ["Every price opens into its breakup.", "Metal, making, stones, tax, each with its working."],
              ["The rate is named and timed.", "Purity, per gram, the time it was set, and where it came from."],
              ["A price is held, visibly.", "When rates move before you pay, you see the difference and choose."],
              ["No invented “MRP”.", "A crossed-out price only ever means a real, recent price of the same piece."],
              ["Discounts say what they discount.", "“20% off making”, never a vague “20% off”."],
            ].map(([t, d]) => (
              <li key={t} className="py-4">
                <p className="font-medium">{t}</p>
                <p className="text-sm text-bg/70">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-label="Collections" className="mx-auto max-w-[1320px] px-4 sm:px-6">
        {collections.map((c, idx) => {
          const items = chapters[idx]?.ok ? chapters[idx].value.items : [];
          return (
            <article key={c.id} className="grid gap-8 border-b border-hairline py-16 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:py-20">
              <div className="lg:sticky lg:top-28 lg:self-start">
                <h2 className="font-display text-display-l">{c.name}</h2>
                <p className="mt-3 max-w-sm text-body-l text-muted">{c.blurb}</p>
                <Link href={`/collections/${c.slug}`} className="mt-6 inline-flex items-center gap-2 font-medium hover:underline">
                  Explore {c.name} <ArrowRight className="size-4" />
                </Link>
              </div>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
                {items.map((card) => (
                  <li key={card.id}>
                    <ProductCard card={card} />
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </section>
    </>
  );
}
