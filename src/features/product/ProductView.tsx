"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ShieldCheck, Ruler, RefreshCcw } from "lucide-react";
import { useRpc } from "@/api/hooks";
import type { Category, Collection, Product, Variant } from "@/core/domain/catalog";
import { stoneWeight } from "@/core/domain/catalog";
import { formatCarats, formatGrams, formatINR } from "@/core/domain/format";
import { PURITIES, type GoldColour, type Purity } from "@/core/domain/metal";
import type { StoreSettings } from "@/core/domain/settings";
import { applyBp, bp, type Paise } from "@/core/domain/units";
import type { Quote } from "@/core/use-cases/pricing";
import { bag } from "@/features/bag/store";
import { Ledger } from "@/features/pricing/Ledger";
import { PriceStory } from "@/features/pricing/PriceStory";
import { stoneName } from "@/features/pricing/describe";
import { timeIST, sourceLabel } from "@/features/rates/RateStrip";
import { ProductViewer } from "@/features/viewer";
import { cn } from "@/lib/cn";
import { Rolling } from "@/ui/Rolling";

function Choice<T extends string>({ label, options, value, onChange, render }: { label: string; options: T[]; value: T | undefined; onChange: (v: T) => void; render?: (v: T) => string }) {
  if (options.length < 2) return null;
  return (
    <fieldset className="mt-6">
      <legend className="micro text-muted">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={o === value}
            onClick={() => onChange(o)}
            className={cn(
              "num min-h-11 min-w-11 rounded-xs border px-3 text-sm capitalize transition-colors",
              o === value ? "border-ink bg-ink text-bg" : "border-hairline-strong hover:border-ink",
            )}
          >
            {render ? render(o) : o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const uniq = <T,>(xs: (T | undefined)[]) => [...new Set(xs.filter((x): x is T => x !== undefined))];

export function ProductView({
  product,
  category,
  collections,
  settings,
  initialQuote,
}: {
  product: Product;
  category: Category;
  collections: Collection[];
  settings: StoreSettings;
  initialQuote?: Quote | undefined;
}) {
  const first = product.variants.find((v) => v.stock > 0) ?? product.variants[0]!;
  const [sel, setSel] = useState<{ purity: Purity; colour?: GoldColour | undefined; size?: string | undefined }>({ purity: first.purity, colour: first.colour, size: first.size });

  const purities = uniq(product.variants.map((v) => v.purity));
  const colours = uniq(product.variants.filter((v) => v.purity === sel.purity).map((v) => v.colour));
  const sizes = uniq(product.variants.filter((v) => v.purity === sel.purity && v.colour === sel.colour).map((v) => v.size));

  const variant: Variant = useMemo(
    () =>
      product.variants.find((v) => v.purity === sel.purity && v.colour === sel.colour && v.size === sel.size) ??
      product.variants.find((v) => v.purity === sel.purity && v.colour === sel.colour) ??
      product.variants.find((v) => v.purity === sel.purity) ??
      first,
    [product.variants, sel, first],
  );

  const { data: quote, dataUpdatedAt } = useRpc(
    "pricing.quote",
    { productId: product.id, variantId: variant.id, qty: 1 },
    { refetchInterval: 60_000, ...(initialQuote && initialQuote.variantId === variant.id ? { initialData: initialQuote } : {}) },
  );
  void dataUpdatedAt;

  const metal = PURITIES[variant.purity].metal;
  const detail = `${PURITIES[variant.purity].label}${variant.colour ? ` ${variant.colour}` : ""}${variant.size ? ` · size ${variant.size}` : ""}`;
  const available = variant.stock > 0 || variant.madeToOrder;

  // OJS-X1: exchange value per component, at today's price.
  const exchange = quote
    ? applyBp(quote.breakup.components.metal, bp(settings.exchange.gold * 100)) +
      variant.stones.reduce((s, st) => {
        const pct = st.kind === "diamond" ? settings.exchange.diamond : st.kind === "polki" ? settings.exchange.polki : settings.exchange.gemstone;
        return s + applyBp(st.value, bp(pct * 100));
      }, 0)
    : null;

  const stockNote = variant.stock > 0 ? (variant.stock === 1 ? "One piece in stock" : "In stock, ships in 2 days") : variant.madeToOrder ? "Made to order in 7–10 days" : "Currently unavailable";
  const add = () => bag.add({ productId: product.id, variantId: variant.id, name: product.name, slug: product.slug, detail });
  const price = quote ? <Rolling value={quote.breakup.total} format={(v) => formatINR(v as Paise)} /> : "—";
  const rateLine = quote ? (
    <p className="num mt-1 text-sm text-muted">
      At {PURITIES[variant.purity].label} {formatINR(quote.breakup.rate as unknown as Paise)}/g · {timeIST(quote.breakup.rateAt)} IST · {sourceLabel(quote.breakup.rateSnapshotId.startsWith("sim") ? "simulated" : "board")}
    </p>
  ) : null;

  const choices = (
    <>
      <Choice label="Purity" options={purities} value={sel.purity} onChange={(purity) => {
        const v = product.variants.find((x) => x.purity === purity)!;
        setSel({ purity, colour: v.colour, size: v.size });
      }} render={(p) => PURITIES[p].label} />
      <Choice label="Gold colour" options={colours} value={sel.colour} onChange={(colour) => setSel((s) => ({ ...s, colour }))} />
      <Choice label={category.id === "chains" ? "Length" : category.id === "bangles" ? "Bangle size" : "Size"} options={sizes} value={sel.size} onChange={(size) => setSel((s) => ({ ...s, size }))} />
    </>
  );

  const buy = (
    <div className="mt-6">
      <button className="btn btn-primary w-full" disabled={!available} onClick={add}>
        {available ? "Add to bag" : "Out of stock"}
      </button>
      <p className="mt-2 text-sm text-muted">{stockNote}</p>
    </div>
  );

  const panel = (
    <div className="rounded-xs border border-hairline bg-bg/90 p-6 shadow-soft backdrop-blur-[2px]">
      <p className="text-sm text-muted">{detail}</p>
      <p className="num mt-1 text-[1.75rem] font-medium leading-tight tracking-[-0.02em]">{price}</p>
      <p className="text-sm text-muted">incl. GST</p>
      {choices}
      {buy}
    </div>
  );

  return (
    <>
      <PriceStory
        breakup={quote?.breakup}
        product={product}
        variant={variant}
        metalWord={metal}
        label={`${product.name} in ${detail}, shown in 3D and taken apart into the parts of its price.`}
        intro={
          <>
            <nav aria-label="Breadcrumb" className="text-sm text-muted">
              <ol className="flex flex-wrap gap-2">
                <li><Link href="/jewellery" className="hover:text-ink">Jewellery</Link> /</li>
                <li><Link href={`/jewellery/${category.slug}`} className="hover:text-ink">{category.title}</Link></li>
              </ol>
            </nav>
            <h1 className="mt-2 font-display text-display-l sm:mt-3">{product.name}</h1>
            <p className="mt-2 hidden text-body-l text-muted sm:block">{product.tagline}</p>
            <p className="num mt-4 sm:mt-6 text-[2.25rem] font-medium leading-none tracking-[-0.02em]">{price}</p>
            {rateLine}
          </>
        }
        aside={panel}
        finale={
          <button className="btn btn-primary w-full" disabled={!available} onClick={add}>
            {available ? `Add to bag` : "Out of stock"}
          </button>
        }
      />

      {/* Phones: choices after the story, and a bar that keeps the price and the button in reach. */}
      <div className="mx-auto max-w-[1320px] px-4 pt-8 sm:px-6 lg:hidden">
        <h2 className="font-medium">Choose yours</h2>
        {choices}
        {buy}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-hairline bg-bg/95 px-4 py-3 backdrop-blur-[6px] lg:hidden">
        <div className="min-w-0 flex-1">
          <p className="num text-lg font-medium leading-tight">{price}</p>
          <p className="truncate text-xs text-muted">{detail}</p>
        </div>
        <button className="btn btn-primary" disabled={!available} onClick={add}>{available ? "Add to bag" : "Out of stock"}</button>
      </div>

    <div className="mx-auto max-w-[1320px] px-4 pb-24 sm:px-6 lg:pb-0">
      <div className="grid gap-x-16 gap-y-8 pt-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div>
          <section aria-labelledby="breakup-title">
            <h2 id="breakup-title" className="font-display text-h3">The full breakup</h2>
            {quote ? <Ledger className="mt-4" breakup={quote.breakup} product={product} variant={variant} /> : <div className="mt-4 h-64 animate-pulse bg-surface" />}
            <p className="mt-3 text-xs text-muted">GST shown for delivery within Telangana (CGST + SGST). Other states are charged IGST at the same total rate; you&apos;ll see it at checkout.</p>
          </section>
          <section className="mt-12">
            <h2 className="font-display text-h3">Turn it in your hand</h2>
            <div className="jaali relative mt-4 aspect-[4/3] bg-surface">
              <ProductViewer recipe={product.model} purity={variant.purity} colour={variant.colour} label={`3D view of ${product.name} in ${detail}. Drag to turn it.`} />
              <p className="pointer-events-none absolute bottom-3 left-4 text-sm text-muted">Drag to turn · scroll to look closer</p>
            </div>
            <p className="mt-2 text-xs text-muted">A to-scale 3D render, not a photograph. Metal colour follows the purity you choose.</p>
          </section>
        </div>

        <div>
          <section aria-labelledby="specs" className="border-t border-hairline pt-6 lg:border-t-0 lg:pt-0">
            <h2 id="specs" className="font-medium">Weights &amp; materials</h2>
            <dl className="num mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <dt className="text-muted">Gross weight</dt><dd>{formatGrams(variant.grossWeight)}{variant.madeToOrder && variant.stock === 0 ? " approx. ±5%" : ""}</dd>
              <dt className="text-muted">Net {metal} weight</dt><dd>{formatGrams(variant.netWeight)}</dd>
              {variant.stones.length ? (<><dt className="text-muted">Stone weight</dt><dd>{formatCarats(stoneWeight(variant))}</dd></>) : null}
              <dt className="text-muted">Purity</dt><dd>{PURITIES[variant.purity].label}</dd>
              <dt className="text-muted">SKU</dt><dd className="font-mono text-xs">{variant.sku}</dd>
              {variant.stones.map((s, i) => (
                <div key={i} className="col-span-2 grid grid-cols-2 gap-x-6">
                  <dt className="text-muted">{stoneName(s.kind)}{s.labGrown ? " (lab-grown)" : ""}</dt>
                  <dd>
                    {s.count > 1 ? `${s.count} stones, ` : ""}{formatCarats(s.weight)}{s.grade ? ` · ${s.grade}` : ""}
                    {s.certificate ? <span className="block text-muted">{s.certificate.lab} certificate {s.certificate.number}</span> : null}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {variant.huid ? (
            <section aria-labelledby="hallmark" className="mt-8 flex gap-4 border-t border-hairline pt-6">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-accent-text" strokeWidth={1.5} />
              <div>
                <h2 id="hallmark" className="font-medium">BIS hallmarked</h2>
                <p className="mt-1 text-sm">
                  Mark: BIS logo · <span className="num">{PURITIES[variant.purity].label.replace(" · ", "")}</span> · HUID <span className="font-mono">{variant.huid}</span>
                </p>
                <p className="mt-1 text-sm text-muted">Verify the HUID yourself in the BIS Care app (&ldquo;Verify HUID&rdquo;). This demo&apos;s HUIDs are illustrative.</p>
              </div>
            </section>
          ) : null}

          <section aria-labelledby="exchange" className="mt-8 flex gap-4 border-t border-hairline pt-6">
            <RefreshCcw className="mt-0.5 size-5 shrink-0 text-accent-text" strokeWidth={1.5} />
            <div>
              <h2 id="exchange" className="font-medium">Lifetime exchange</h2>
              <p className="mt-1 text-sm">
                Gold at {settings.exchange.gold}% of the day&apos;s value{variant.stones.some((s) => s.kind === "diamond") ? `, diamonds at ${settings.exchange.diamond}%` : ""}
                {variant.stones.some((s) => !["diamond", "polki"].includes(s.kind)) ? `, gemstones at ${settings.exchange.gemstone}%` : ""}
                {variant.stones.some((s) => s.kind === "polki") ? `, polki at ${settings.exchange.polki}%` : ""}. Making charges and GST are not refunded.
              </p>
              {exchange !== null ? <p className="num mt-1 text-sm text-muted">Today that would be about {formatINR(exchange as Paise)}.</p> : null}
              <p className="mt-1 text-sm text-muted">{settings.returnWindowDays}-day returns, full refund.</p>
            </div>
          </section>

          {category.id === "rings" || category.id === "bangles" ? (
            <section className="mt-8 flex gap-4 border-t border-hairline pt-6">
              <Ruler className="mt-0.5 size-5 shrink-0 text-accent-text" strokeWidth={1.5} />
              <p className="text-sm">Not sure of your size? Measure a {category.id === "rings" ? "ring" : "bangle"} you already own across its inside edge, in millimetres. The size guide arrives in the next milestone.</p>
            </section>
          ) : null}

          <section aria-labelledby="story" className="mt-10 border-t border-hairline pt-6">
            <h2 id="story" className="font-medium">The piece</h2>
            <p className="mt-3 max-w-[60ch] text-body-l">{product.story}</p>
            {product.craft ? <p className="mt-4 max-w-[60ch] text-muted">{product.craft}</p> : null}
            {collections.length ? (
              <p className="mt-4 text-sm">
                From{" "}
                {collections.map((c, i) => (
                  <span key={c.id}>
                    {i > 0 ? " and " : ""}
                    <Link href={`/collections/${c.slug}`} className="link">{c.name}</Link>
                  </span>
                ))}
              </p>
            ) : null}
          </section>
        </div>
      </div>
    </div>
    </>
  );
}
