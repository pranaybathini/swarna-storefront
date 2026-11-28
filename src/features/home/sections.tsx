/**
 * The homepage, chapter by chapter (docs/07). Server components; interaction lives in small
 * client islands (cards, calculator). Imagery is the catalogue's own 3D renders, composed like
 * still lifes: no stock photography, and the caption says so.
 */
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { ProcOutput } from "@/core/api/procedures";
import { formatGrams, formatINR, formatRate } from "@/core/domain/format";
import { PURITIES, type Purity } from "@/core/domain/metal";
import type { Breakup } from "@/core/domain/pricing";
import type { SchemePlan } from "@/core/domain/scheme";
import type { Milligrams, Paise } from "@/core/domain/units";
import type { ProductCard as Card } from "@/core/use-cases/catalog";
import { ProductCard } from "@/features/catalog/ProductCard";
import { sourceLabel, timeIST } from "@/features/rates/labels";
import { cn } from "@/lib/cn";
import { Delta } from "@/ui/Delta";
import { SavingsCalc } from "./SavingsCalc";

const R = (id: string, view?: "side" | "macro") => `/renders/${id}${view ? `-${view}` : ""}.webp`;
const W = "mx-auto max-w-[1320px] px-4 sm:px-6";

function Head({ id, title, lede, link, dark }: { id: string; title: ReactNode; lede?: ReactNode; link?: [string, string]; dark?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
      <div className="max-w-[40rem]">
        <h2 id={id} className="font-display text-display-l">{title}</h2>
        {lede ? <p className={cn("mt-3 text-body-l", dark ? "text-ivory/70" : "text-muted")}>{lede}</p> : null}
      </div>
      {link ? (
        <Link href={link[1]} className={cn("group inline-flex items-center gap-2 border-b pb-1 text-[0.9375rem] font-medium", dark ? "border-ivory/30 hover:border-ivory" : "border-hairline-strong hover:border-ink")}>
          {link[0]} <ArrowRight className="size-4 transition-transform duration-[240ms] group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  );
}

/** A render placed in a still life. `l/t/w` are % of the stage; `z` stacks; `r` rotates. */
function Piece({ id, view, l, t, w, z = 1, r = 0, alt, priority }: { id: string; view?: "side" | "macro"; l: number; t: number; w: number; z?: number; r?: number; alt: string; priority?: boolean }) {
  return (
    <div className="absolute" style={{ left: `${l}%`, top: `${t}%`, width: `${w}%`, zIndex: z, rotate: `${r}deg` }}>
      <div className="relative aspect-square drop-shadow-[0_18px_22px_rgb(0_0_0/0.45)]">
        <Image src={R(id, view)} alt={alt} fill sizes={`${Math.round(w * 0.9)}vw`} priority={priority ?? false} className="object-contain" />
      </div>
    </div>
  );
}

// ── A. Campaign hero ──────────────────────────────────────────────────────────

export function Hero({ rates, designs }: { rates: ProcOutput<"rates.current"> | undefined; designs: number }) {
  const g22 = rates?.current.board["22K"];
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden bg-espresso text-ivory">
      {/* Light pool: the stage is lit from upper right, like a counter under a lamp. */}
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_70%_at_72%_42%,rgb(217_189_126/0.20),transparent_70%)]" />
      <div className={cn(W, "relative grid min-h-[min(46rem,calc(100dvh-8rem))] items-center gap-6 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-0")}>
        <div className="relative z-10 max-w-[34rem] py-4 lg:py-20">
          <h1 id="hero-title" className="font-display text-[clamp(2.75rem,1.7rem+3.6vw,4.75rem)] leading-[1] tracking-[-0.015em]">
            Gold for every <em className="whitespace-nowrap text-champagne italic">chapter.</em>
          </h1>
          <p className="mt-6 max-w-[30rem] text-body-l text-ivory/75">
            Kundan for the wedding, hoops for the Monday after. {designs} designs in gold, silver and platinum, each priced live from today&apos;s rate, with every rupee shown.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/jewellery" className="btn bg-champagne text-kajal hover:bg-ivory">
              Explore jewellery <ArrowRight className="size-4" />
            </Link>
            <Link href="/collections" className="btn border border-ivory/30 text-ivory hover:border-ivory">
              Discover collections
            </Link>
          </div>
          {g22 && rates ? (
            <Link href="/rates" className="mt-10 inline-flex items-baseline gap-2 text-sm text-ivory/70 hover:text-ivory">
              <span className="relative top-[-1px] inline-block size-1.5 rounded-full bg-champagne" aria-hidden />
              <span>
                22K today <span className="num font-medium text-ivory">{formatRate(g22)}</span> · {timeIST(rates.current.at)} IST · {sourceLabel(rates.current.source)}
              </span>
            </Link>
          ) : null}
        </div>
        <div className="relative -mx-4 aspect-[5/4] sm:mx-0 lg:aspect-auto lg:h-full lg:min-h-[40rem]" role="img" aria-label="A still life of Swarna pieces: a kundan choker, temple jhumkas, a carved kada, a halo diamond ring and an emerald pendant.">
          <Piece id="utsav-kundan-choker" l={12} t={2} w={70} z={2} alt="" priority />
          <Piece id="panna-teardrop-pendant" l={70} t={6} w={28} z={1} r={3} alt="" />
          <Piece id="utsav-temple-jhumkas" view="side" l={0} t={42} w={32} z={3} r={-6} alt="" />
          <Piece id="taara-halo-ring" view="side" l={31} t={52} w={30} z={4} alt="" />
          <Piece id="utsav-carved-kada" view="side" l={58} t={48} w={38} z={3} r={8} alt="" />
          <p className="absolute right-4 bottom-4 text-[0.6875rem] text-ivory/45 sm:right-0">Rendered in 3D from each piece&apos;s own specification.</p>
        </div>
      </div>
    </section>
  );
}

// ── B. Shop by category ──────────────────────────────────────────────────────

const CATS: { title: string; href: string; id: string; view?: "side" | "macro"; note: string }[] = [
  { title: "Rings", href: "/jewellery/rings", id: "kamal-ruby-cocktail-ring", note: "Solitaires, bands, cocktail" },
  { title: "Earrings", href: "/jewellery/earrings", id: "utsav-temple-jhumkas", note: "Studs, hoops, jhumkas" },
  { title: "Necklaces", href: "/jewellery/necklaces", id: "taara-line-necklace", note: "Line, bar, haar" },
  { title: "Bangles", href: "/jewellery/bangles", id: "utsav-carved-kada", view: "side", note: "Plain, carved, diamond" },
  { title: "Chains", href: "/jewellery/chains", id: "rope-chain-20", note: "Rope, box, curb" },
  { title: "Pendants", href: "/jewellery/pendants", id: "panna-teardrop-pendant", note: "Om, initials, emerald" },
];

export function Categories({ counts }: { counts: Record<string, number> }) {
  return (
    <section aria-labelledby="cat-title" className={cn(W, "py-20 lg:py-28")}>
      <Head id="cat-title" title="Shop by piece" link={["All jewellery", "/jewellery"]} />
      <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5 lg:grid-rows-2">
        <li className="col-span-2 row-span-2 lg:col-span-2">
          <Link href="/jewellery?occasion=wedding" className="group relative flex h-full min-h-[22rem] flex-col justify-end overflow-hidden bg-espresso p-6 text-ivory sm:p-8">
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_38%,rgb(217_189_126/0.22),transparent_75%)]" />
            <div className="absolute inset-x-0 top-0 bottom-24">
              <Image src={R("utsav-kundan-choker", "macro")} alt="" fill sizes="(min-width:1024px) 40vw, 100vw" className="object-contain object-top transition-transform duration-[480ms] ease-[var(--ease-settle)] group-hover:scale-[1.03]" />
            </div>
            <div className="relative flex items-end justify-between gap-4">
              <div>
                <h3 className="font-display text-[2rem] leading-none">Bridal</h3>
                <p className="mt-2 text-sm text-ivory/70">Kundan, temple and polki for the wedding, and the days around it.</p>
              </div>
              <ArrowUpRight className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
          </Link>
        </li>
        {CATS.map((c) => (
          <li key={c.title}>
            <Link href={c.href} className="group block">
              <div className="relative aspect-square overflow-hidden bg-surface">
                <Image src={R(c.id, c.view)} alt="" fill sizes="(min-width:1024px) 20vw, 50vw" className="object-contain p-[12%] transition-transform duration-[480ms] ease-[var(--ease-settle)] group-hover:scale-[1.05]" />
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <h3 className="font-display text-[1.375rem] leading-tight group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">{c.title}</h3>
                <span className="num text-sm text-muted">{counts[c.href.split("/").pop()!] ?? ""}</span>
              </div>
              <p className="text-sm text-muted">{c.note}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── C. New arrivals ──────────────────────────────────────────────────────────

export function NewArrivals({ items }: { items: Card[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="new-title" className="border-t border-hairline bg-surface/60">
      <div className={cn(W, "py-20 lg:py-24")}>
        <Head id="new-title" title="New arrivals" lede="Just off the bench, and priced from this morning's rate." link={["See everything new", "/jewellery?sort=newest"]} />
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
          {items.slice(0, 8).map((c, i) => (
            <li key={c.id} className={i >= 4 ? "hidden lg:block" : undefined}>
              <ProductCard card={c} morph={false} hideNew />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ── D. Bestsellers: a ranked shelf, not another grid ─────────────────────────

export function Bestsellers({ items }: { items: Card[] }) {
  const [first, ...rest] = items;
  if (!first) return null;
  return (
    <section aria-labelledby="best-title" className={cn(W, "py-20 lg:py-28")}>
      <Head id="best-title" title="Most loved" lede="The pieces chosen most often this season, in order." link={["Shop bestsellers", "/jewellery?sort=popular"]} />
      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:gap-12">
        <Link href={`/p/${first.slug}`} className="group relative block overflow-hidden bg-espresso text-ivory">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_42%,rgb(217_189_126/0.18),transparent_75%)]" />
          <div className="relative aspect-[5/4]">
            <Image src={R(first.id, "side")} alt={`${first.name}, ${PURITIES[first.purity].label}`} fill sizes="(min-width:1024px) 50vw, 100vw" className="object-contain p-[12%] transition-transform duration-[480ms] ease-[var(--ease-settle)] group-hover:scale-[1.03]" />
          </div>
          <div className="relative flex items-end justify-between gap-4 p-6 pt-0 sm:p-8 sm:pt-0">
            <div>
              <p className="num text-sm text-champagne">No. 1</p>
              <h3 className="mt-1 font-display text-[2rem] leading-tight">{first.name}</h3>
              <p className="num mt-1 text-sm text-ivory/70">{PURITIES[first.purity].label} · {formatGrams(first.netWeight)}</p>
            </div>
            <p className="num text-xl">{formatINR(first.price)}</p>
          </div>
        </Link>
        <ol className="divide-y divide-hairline self-start border-y border-hairline">
          {rest.slice(0, 5).map((c, i) => (
            <li key={c.id}>
              <Link href={`/p/${c.slug}`} className="group grid grid-cols-[2rem_5.5rem_minmax(0,1fr)_auto] items-center gap-4 py-4">
                <span className="num text-sm text-muted">{i + 2}</span>
                <span className="relative aspect-square bg-surface">
                  <Image src={R(c.id)} alt="" fill sizes="88px" className="object-contain p-2 transition-transform duration-[480ms] group-hover:scale-[1.06]" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-display text-[1.25rem] leading-tight group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">{c.name}</span>
                  <span className="num block text-sm text-muted">{PURITIES[c.purity].label} · {formatGrams(c.netWeight)}</span>
                </span>
                <span className="num text-right">{formatINR(c.price)}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ── E. Editorial campaigns: five compositions, none repeated ─────────────────

function MiniCard({ c, dark }: { c: Card; dark?: boolean }) {
  return (
    <Link href={`/p/${c.slug}`} className="group block">
      <div className={cn("relative aspect-square", dark ? "bg-ivory/[0.06]" : "bg-surface")}>
        <Image src={R(c.id)} alt={`${c.name}, ${PURITIES[c.purity].label}`} fill sizes="(min-width:1024px) 16vw, 45vw" className="object-contain p-[12%] transition-transform duration-[480ms] group-hover:scale-[1.05]" />
      </div>
      <p className="mt-2 truncate text-[0.9375rem] group-hover:underline">{c.name}</p>
      <p className={cn("num text-sm", dark ? "text-ivory/65" : "text-muted")}>{formatINR(c.price)}</p>
    </Link>
  );
}

export function Campaigns({ everyday, bridal, festive, contemporary, diamond }: Record<"everyday" | "bridal" | "festive" | "contemporary" | "diamond", Card[]>) {
  return (
    <div id="collections" aria-label="Collections" className="scroll-mt-24">
      {/* 1 · Everyday elegance: text left, an offset trio right. */}
      <section aria-labelledby="c-everyday" className="border-t border-hairline">
        <div className={cn(W, "grid gap-10 py-20 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16 lg:py-28")}>
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 id="c-everyday" className="font-display text-display-l">Everyday elegance</h2>
            <p className="mt-4 max-w-[34ch] text-body-l text-muted">Light enough to forget you&apos;re wearing them. Hoops, studs and stacking bands in 18K and 22K, most under five grams.</p>
            <Link href="/jewellery?occasion=daily" className="mt-8 inline-flex items-center gap-2 font-medium hover:underline">Shop everyday pieces <ArrowRight className="size-4" /></Link>
          </div>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {everyday.slice(0, 3).map((c, i) => (
              <li key={c.id} className={cn(i === 1 && "sm:translate-y-12", i === 2 && "hidden sm:block")}>
                <MiniCard c={c} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 2 · Wedding and bridal: full-bleed dark band, the macro carries it. */}
      <section aria-labelledby="c-bridal" className="relative overflow-hidden bg-espresso text-ivory">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(55%_80%_at_70%_50%,rgb(217_189_126/0.16),transparent_70%)]" />
        <div className={cn(W, "relative grid items-center gap-8 py-16 lg:grid-cols-2 lg:py-0")}>
          <div className="max-w-[30rem] lg:py-28">
            <h2 id="c-bridal" className="font-display text-display-xl leading-[1]">Wedding and bridal</h2>
            <p className="mt-6 text-body-l text-ivory/75">Kundan chokers, temple jhumkas and rani haars, made by hand in 22K. Heavy pieces, weighed to the milligram and priced at the rate on the day you buy.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/jewellery?occasion=wedding" className="btn bg-champagne text-kajal hover:bg-ivory">Explore bridal <ArrowRight className="size-4" /></Link>
              <Link href="/schemes" className="btn border border-ivory/30 hover:border-ivory">Save towards it monthly</Link>
            </div>
          </div>
          <div className="relative aspect-square lg:aspect-auto lg:h-[36rem]">
            <Image src={R("utsav-kundan-choker")} alt="Utsav kundan choker: polki-style stones set in 22K gold with emerald drops." fill sizes="(min-width:1024px) 50vw, 100vw" className="scale-[1.18] object-contain" />
          </div>
        </div>
        {bridal.length ? (
          <div className={cn(W, "relative pb-16")}>
            <ul className="grid grid-cols-2 gap-4 border-t border-ivory/15 pt-8 sm:grid-cols-4">
              {bridal.slice(0, 4).map((c) => (
                <li key={c.id}><MiniCard c={c} dark /></li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {/* 3 · Festive: image left, words right, two pieces beneath the words. */}
      <section aria-labelledby="c-festive" className={cn(W, "grid items-center gap-10 py-20 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16 lg:py-28")}>
        <div className="relative aspect-[4/3] overflow-hidden bg-[linear-gradient(160deg,#efe4cf,#e2d2b4)]">
          <Image src={R("utsav-temple-jhumkas")} alt="Utsav temple jhumkas, with a ruby at the stud and pearl drops." fill sizes="(min-width:1024px) 55vw, 100vw" className="object-contain p-[6%]" />
        </div>
        <div>
          <h2 id="c-festive" className="font-display text-display-l">For the festive season</h2>
          <p className="mt-4 max-w-[38ch] text-body-l text-muted">Diwali, Akshaya Tritiya, Onam, Durga Puja. Coins and temple gold to mark the day, at the day&apos;s rate.</p>
          <ul className="mt-8 grid grid-cols-2 gap-4">
            {festive.slice(0, 2).map((c) => (
              <li key={c.id}><MiniCard c={c} /></li>
            ))}
          </ul>
          <Link href="/jewellery?occasion=festive" className="mt-8 inline-flex items-center gap-2 font-medium hover:underline">Shop festive <ArrowRight className="size-4" /></Link>
        </div>
      </section>

      {/* 4 · Contemporary gold: typographic, a clean strip on ivory with hairlines. */}
      <section aria-labelledby="c-contemporary" className="border-y border-hairline bg-bg">
        <div className={cn(W, "py-20 lg:py-24")}>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
            <h2 id="c-contemporary" className="font-display text-[clamp(2.5rem,1.4rem+4vw,5rem)] leading-[1] tracking-[-0.01em]">Contemporary gold. <span className="text-muted">One clean line.</span></h2>
            <p className="max-w-[40ch] text-body-l text-muted lg:justify-self-end">The Rekha collection: bars, bands and box chains for the office and after. Low making charges, because clean lines take less handwork.</p>
          </div>
          <ul className="mt-12 grid grid-cols-2 divide-hairline border-t border-hairline sm:grid-cols-4 sm:divide-x">
            {contemporary.slice(0, 4).map((c) => (
              <li key={c.id} className="px-0 pt-6 sm:px-5 sm:first:pl-0 sm:last:pr-0">
                <MiniCard c={c} />
              </li>
            ))}
          </ul>
          <Link href="/collections/rekha" className="mt-10 inline-flex items-center gap-2 font-medium hover:underline">Explore Rekha <ArrowRight className="size-4" /></Link>
        </div>
      </section>

      {/* 5 · Diamonds: cool and bright, the certificate is the hero detail. */}
      <section aria-labelledby="c-diamond" className="bg-[#f4f3f0]">
        <div className={cn(W, "grid items-center gap-10 py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:py-28")}>
          <div className="order-last lg:order-none">
            <h2 id="c-diamond" className="font-display text-display-l">Diamond jewellery</h2>
            <p className="mt-4 max-w-[38ch] text-body-l text-muted">Natural and lab-grown, always labelled which. Stones above 0.30 ct carry an IGI or GIA certificate number you can check before you buy.</p>
            <ul className="mt-8 space-y-3">
              {diamond.slice(0, 3).map((c) => (
                <li key={c.id}>
                  <Link href={`/p/${c.slug}`} className="group flex items-center justify-between gap-4 border-b border-hairline pb-3">
                    <span className="group-hover:underline">{c.name}{c.labGrown ? <span className="ml-2 text-sm text-muted">lab-grown</span> : null}</span>
                    <span className="num text-muted">{formatINR(c.price)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/jewellery?stone=diamond" className="mt-8 inline-flex items-center gap-2 font-medium hover:underline">Shop diamonds <ArrowRight className="size-4" /></Link>
          </div>
          <div className="relative grid grid-cols-2 gap-4">
            <div className="relative col-span-2 aspect-[16/10] bg-[radial-gradient(60%_70%_at_50%_45%,#ffffff,#e9e8e4)]">
              <Image src={R("taara-halo-ring", "macro")} alt="Taara halo ring, close up: a centre diamond ringed by eighteen small ones." fill sizes="(min-width:1024px) 55vw, 100vw" className="object-contain" />
            </div>
            <div className="relative aspect-square bg-[#ebeae6]">
              <Image src={R("taara-diamond-studs", "side")} alt="Taara diamond studs" fill sizes="(min-width:1024px) 27vw, 50vw" className="object-contain p-[12%]" />
            </div>
            <div className="relative aspect-square bg-[#ebeae6]">
              <Image src={R("rekha-tennis-bracelet", "side")} alt="Rekha tennis bracelet" fill sizes="(min-width:1024px) 27vw, 50vw" className="object-contain p-[8%]" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

// ── F. Pricing transparency ──────────────────────────────────────────────────

const RATE_ROWS: Purity[] = ["24K", "22K", "18K", "S999", "PT950"];

export function Pricing({ rates, sample }: { rates: ProcOutput<"rates.current"> | undefined; sample?: { name: string; slug: string; netWeight: Milligrams; purity: Purity; makingLabel: string; stoneLabel?: string; breakup: Breakup } | undefined }) {
  const b = sample?.breakup;
  const line = (k: ReactNode, v: Paise, sub?: ReactNode, strong?: boolean) => (
    <div className={cn("grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 py-3", strong && "border-t border-ivory/25 pt-4 text-lg font-medium")}>
      <dt>
        {k}
        {sub ? <span className="block text-sm text-ivory/60">{sub}</span> : null}
      </dt>
      <dd className="num text-right">{formatINR(v)}</dd>
    </div>
  );
  return (
    <section id="pricing" aria-labelledby="price-title" className="scroll-mt-24 bg-kajal text-ivory">
      <div className={cn(W, "py-20 lg:py-28")}>
        <Head id="price-title" title="Every rupee, shown" lede="A gold price is weight times rate, plus work and tax. Most jewellers show you the total. We show the sum." link={["Today's rates and charts", "/rates"]} dark />
        <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            <h3 className="text-sm font-medium text-champagne">Today&apos;s board, per gram</h3>
            {rates ? (
              <>
                <table className="num mt-4 w-full text-[0.9375rem]">
                  <caption className="sr-only">Metal rates per gram, with the change since yesterday</caption>
                  <tbody className="divide-y divide-ivory/12">
                    {RATE_ROWS.map((p) => (
                      <tr key={p}>
                        <th scope="row" className="py-3 text-left font-normal text-ivory/75">{PURITIES[p].label}</th>
                        <td className="py-3 text-right font-medium">{formatRate(rates.current.board[p])}</td>
                        <td className="w-24 py-3 text-right"><Delta value={(rates.current.board[p] - rates.previous[p]) as Paise} className="text-sm text-ivory/70" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-sm text-ivory/55">Set {timeIST(rates.current.at)} IST · {sourceLabel(rates.current.source)}. Every price on the site moves with this board.</p>
              </>
            ) : null}
          </div>
          {b && sample ? (
            <div className="rounded-xs border border-ivory/15 p-6 sm:p-8">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-h3">{sample.name}, worked out</h3>
                <Link href={`/p/${sample.slug}`} className="text-sm text-champagne hover:underline">Open its live breakup</Link>
              </div>
              <dl className="mt-4 divide-y divide-ivory/12">
                {line(`Gold, ${PURITIES[sample.purity].label}`, b.taxable.metal, <span className="num">{formatGrams(sample.netWeight)} net × {formatRate(b.rate)}</span>)}
                {line("Making", b.taxable.making, sample.makingLabel)}
                {b.taxable.stones ? line("Stones", b.taxable.stones, sample.stoneLabel) : null}
                {b.taxable.other ? line("Hallmarking and certification", b.taxable.other) : null}
                {line("GST", b.taxTotal, b.taxes.map((t) => `${t.kind} ${(t.rate / 100).toFixed(1)}%`).join(" + "))}
                {line("You pay", b.total, undefined, true)}
              </dl>
              <p className="mt-4 text-sm text-ivory/55">Net weight is the metal alone: stones are weighed and priced separately, never at the gold rate.</p>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

// ── G. Savings schemes (the savings register: paper, indigo, ledgers) ────────

export function Savings({ plans }: { plans: SchemePlan[] }) {
  const open = plans.filter((p) => p.active);
  return (
    <section data-surface="savings" aria-labelledby="save-title" className="bg-surface text-ink">
      <div className={cn(W, "py-20 lg:py-28")}>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            <h2 id="save-title" className="text-[clamp(2rem,1.4rem+2.4vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.02em]">
              Pay a little each month.
              <br />
              <span className="text-accent">Buy when it&apos;s time.</span>
            </h2>
            <p className="mt-5 max-w-[42ch] text-body-l text-muted">A Swarna savings plan is an advance towards jewellery, paid monthly and kept in a passbook you can see. It is not a deposit, and it promises no return.</p>
            <ol className="mt-10 space-y-6">
              {[
                ["Choose a plan and a monthly amount", "From ₹1,000 a month, for six to eleven months."],
                ["Pay each month", "By UPI, card or net banking. Every payment lands in your passbook the same minute."],
                ["Redeem for jewellery", "At maturity, spend the balance on any piece, with the plan's benefit applied at checkout."],
              ].map(([t, d], i) => (
                <li key={t} className="grid grid-cols-[2.25rem_1fr] gap-3">
                  <span className="num grid size-8 place-items-center rounded-full border border-accent/40 text-sm font-medium text-accent">{i + 1}</span>
                  <div>
                    <p className="font-medium">{t}</p>
                    <p className="text-sm text-muted">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-10 overflow-hidden rounded-[4px] border border-hairline bg-bg">
              <table className="w-full text-sm">
                <caption className="sr-only">Plans open to new members</caption>
                <thead className="bg-[var(--ledger)] text-left text-muted">
                  <tr><th scope="col" className="px-4 py-2 font-medium">Plan</th><th scope="col" className="px-4 py-2 font-medium">Months</th><th scope="col" className="px-4 py-2 font-medium">From</th><th scope="col" className="px-4 py-2 font-medium">Benefit</th></tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {open.map((p) => (
                    <tr key={p.id}>
                      <th scope="row" className="px-4 py-2.5 text-left font-medium">{p.name}</th>
                      <td className="num px-4 py-2.5">{p.tenures.length > 1 ? `${p.tenures[0]}–${p.tenures.at(-1)}` : p.tenures[0]}</td>
                      <td className="num px-4 py-2.5">{formatINR(p.minInstalment)}/mo</td>
                      <td className="px-4 py-2.5 text-muted">{p.benefit.kind === "making-waiver" ? "No making charges" : p.benefit.kind === "bonus-instalment" ? `Month ${(p.tenures.at(-1) ?? 10) + 1} on the store` : p.benefit.kind === "bonus-percent" ? `${p.benefit.rate / 100}% added` : "Gold at maturity rate"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted">Plans, benefits and rates here are simulated demo terms, set by the store&apos;s admin.</p>
          </div>
          <div className="lg:pt-2">
            {open.length ? <SavingsCalc plans={open} /> : null}
          </div>
        </div>
      </div>
    </section>
  );
}

// ── H. Craftsmanship and trust ───────────────────────────────────────────────

const TRUST: [string, string][] = [
  ["Made by hand where it matters", "Casting for plain bands; days of hand-setting for kundan and temple work. The making charge on each piece tells you which."],
  ["BIS hallmarked, every gold piece", "Purity, the assaying centre and a six-character HUID on every piece. Check it yourself in the BIS Care app."],
  ["Weighed twice", "Gross and net weight are measured before listing and again before dispatch, and both are printed on the invoice."],
  ["Priced in the open", "Rate, weight, making, stones and GST on every piece. A price held for 15 minutes, never changed silently."],
  ["Looked after", "Insured delivery, fifteen-day returns, and an exchange table for old gold that is published, not negotiated."],
];

export function Trust() {
  return (
    <section aria-labelledby="trust-title" className={cn(W, "py-20 lg:py-28")}>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:gap-20">
        <div className="relative min-h-[24rem] overflow-hidden bg-espresso lg:min-h-0">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_45%,rgb(217_189_126/0.2),transparent_75%)]" />
          <Image src={R("utsav-carved-kada", "macro")} alt="Utsav carved kada, close up: hand-chased lotus motifs in 22K gold." fill sizes="(min-width:1024px) 50vw, 100vw" className="object-contain" />
        </div>
        <div>
          <h2 id="trust-title" className="font-display text-display-l">Made carefully. Sold plainly.</h2>
          <p className="mt-4 max-w-[44ch] text-body-l text-muted">The rules this store keeps are written down as the Open Jewellery Standard, for any jeweller to adopt.</p>
          <dl className="mt-10 divide-y divide-hairline border-y border-hairline">
            {TRUST.map(([t, d]) => (
              <div key={t} className="grid gap-1 py-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6">
                <dt className="font-medium">{t}</dt>
                <dd className="text-muted">{d}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Link href="/help/hallmarking" className="link">How hallmarking works</Link>
            <Link href="/help/craftsmanship" className="link">On craftsmanship</Link>
            <Link href="/help/returns" className="link">Returns and exchanges</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── I. Testimonials (illustrative, and labelled so) ──────────────────────────

const VOICES = [
  { q: "I could see exactly what the making charge was on my daughter's choker. My jeweller of twenty years never once showed me that.", who: "Lalitha", where: "Chennai", piece: "Utsav kundan choker" },
  { q: "The price held while I checked with my husband. When the rate moved, it told me, instead of quietly charging more.", who: "Farah", where: "Pune", piece: "Taara diamond studs" },
  { q: "Ten months of the Tola plan, and the passbook showed the grams every month. Bought my first kada with it.", who: "Ravi", where: "Hyderabad", piece: "Swarna Tola, then a kada" },
];

export function Voices() {
  const [lead, ...rest] = VOICES;
  return (
    <section aria-labelledby="voices-title" className="border-t border-hairline bg-surface/60">
      <div className={cn(W, "py-20 lg:py-28")}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="voices-title" className="font-display text-display-l">In their words</h2>
          <p className="rounded-full border border-hairline-strong px-3 py-1 text-sm text-muted">Illustrative testimonials. Swarna is a demo store and has no real customers yet.</p>
        </div>
        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
          <figure>
            <blockquote className="font-display text-[clamp(1.75rem,1.2rem+1.8vw,2.75rem)] leading-[1.2]">&ldquo;{lead!.q}&rdquo;</blockquote>
            <figcaption className="mt-6 text-muted">{lead!.who}, {lead!.where} · <span className="text-ink">{lead!.piece}</span></figcaption>
          </figure>
          <div className="space-y-8 lg:border-l lg:border-hairline lg:pl-12">
            {rest.map((v) => (
              <figure key={v.who}>
                <blockquote className="text-body-l">&ldquo;{v.q}&rdquo;</blockquote>
                <figcaption className="mt-3 text-sm text-muted">{v.who}, {v.where} · <span className="text-ink">{v.piece}</span></figcaption>
              </figure>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ── J. Final conversion ──────────────────────────────────────────────────────

export function Closing() {
  return (
    <section aria-label="Start here" className="grid md:grid-cols-2">
      <Link href="/jewellery" className="group relative flex min-h-[26rem] flex-col justify-end overflow-hidden bg-[#2e251d] p-8 text-ivory sm:p-12">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_60%_at_60%_35%,rgb(217_189_126/0.18),transparent_70%)]" />
        <div className="absolute inset-x-0 top-0 h-3/5">
          <Image src={R("kamal-ruby-cocktail-ring", "side")} alt="" fill sizes="50vw" className="object-contain p-[6%] transition-transform duration-[480ms] ease-[var(--ease-settle)] group-hover:scale-[1.04]" />
        </div>
        <div className="relative">
          <h2 className="font-display text-display-l">Find the piece</h2>
          <p className="mt-2 max-w-[36ch] text-ivory/70">Thirty-six designs, every one with its price worked out.</p>
          <span className="mt-6 inline-flex items-center gap-2 font-medium">Explore jewellery <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></span>
        </div>
      </Link>
      <Link href="/schemes" className="group relative flex min-h-[26rem] flex-col justify-end overflow-hidden bg-neelam p-8 text-ivory sm:p-12">
        <div className="absolute inset-x-0 top-0 h-3/5">
          <Image src={R("gold-coin-10g", "side")} alt="" fill sizes="50vw" className="object-contain p-[12%] transition-transform duration-[480ms] ease-[var(--ease-settle)] group-hover:scale-[1.04]" />
        </div>
        <div className="relative">
          <h2 className="font-display text-display-l">Or save towards it</h2>
          <p className="mt-2 max-w-[36ch] text-ivory/75">From ₹1,000 a month, in a passbook you can open any time.</p>
          <span className="mt-6 inline-flex items-center gap-2 font-medium">Explore savings plans <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></span>
        </div>
      </Link>
    </section>
  );
}
