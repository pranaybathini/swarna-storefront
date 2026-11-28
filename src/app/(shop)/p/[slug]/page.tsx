import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { products } from "@seed/catalog";
import { primaryVariant } from "@/core/domain/catalog";
import { formatINR } from "@/core/domain/format";
import { ProductCard } from "@/features/catalog/ProductCard";
import { ProductView } from "@/features/product/ProductView";
import { serverCall } from "@/server/data";

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const r = await serverCall("catalog.product", { slug });
  if (!r.ok) return { title: "Not found" };
  const p = r.value.product;
  return {
    title: p.name,
    description: `${p.tagline} ${p.story}`.slice(0, 160),
    openGraph: { images: [`/renders/${p.id}.webp`] },
  };
}

export default function ProductPage({ params }: PageProps<"/p/[slug]">) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <Product params={params} />
    </Suspense>
  );
}

function ProductSkeleton() {
  return (
    <div
      className="mx-auto grid max-w-[1320px] gap-12 px-4 pt-14 sm:px-6 lg:grid-cols-[7fr_5fr]"
      aria-busy
    >
      <div className="aspect-square animate-pulse bg-surface" />
      <div className="space-y-4">
        <div className="h-12 w-3/4 animate-pulse bg-surface" />
        <div className="h-6 w-1/2 animate-pulse bg-surface" />
        <div className="h-64 animate-pulse bg-surface" />
      </div>
    </div>
  );
}

async function Product({ params }: { params: PageProps<"/p/[slug]">["params"] }) {
  const { slug } = await params;
  const [r, settings] = await Promise.all([
    serverCall("catalog.product", { slug }),
    serverCall("settings.get", {}),
  ]);
  if (!r.ok || !settings.ok) notFound();
  const { product, category, collections, related } = r.value;
  const v = primaryVariant(product);
  const q = await serverCall("pricing.quote", { productId: product.id, variantId: v.id, qty: 1 });

  // Product JSON-LD. Price is today's computed price; it changes daily with the rate.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.story,
    sku: v.sku,
    image: `/renders/${product.id}.webp`,
    brand: { "@type": "Brand", name: "Swarna" },
    ...(q.ok
      ? {
          offers: {
            "@type": "Offer",
            priceCurrency: "INR",
            price: (q.value.breakup.total / 100).toFixed(2),
            availability:
              v.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
          },
        }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <ProductView
        product={product}
        category={category}
        collections={collections}
        settings={settings.value}
        initialQuote={q.ok ? q.value : undefined}
      />
      {related.length ? (
        <section
          aria-labelledby="related"
          className="mx-auto mt-24 max-w-[1320px] border-t border-hairline px-4 pt-12 sm:px-6"
        >
          <h2 id="related" className="font-display text-h3">
            Pieces that sit well with it
          </h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
            {related.slice(0, 4).map((c) => (
              <li key={c.id}>
                <ProductCard card={c} />
              </li>
            ))}
          </ul>
          <p className="sr-only">
            Prices from {formatINR(Math.min(...related.map((c) => c.price)) as never)}
          </p>
        </section>
      ) : null}
    </>
  );
}
