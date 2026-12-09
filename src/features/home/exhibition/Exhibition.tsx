"use client";
/**
 * The homepage exhibition: five chapters beside one pinned stage.
 *
 *   01 The house       one piece, lit, the reveal
 *   02 The collection  the piece steps back and the collection arrives around it
 *   03 Craft           the camera moves in on the stones
 *   04 The price       a ruby ring comes apart into the lines of its real price
 *   05 Savings         instalments stack up, then are spent on a piece
 *
 * Only the stage is pinned. The story scrolls natively beside it (under it on phones), so the
 * text always moves with the visitor's hand; nothing fades out of reach and nothing hijacks the
 * wheel. The stage follows the text: the chapter coordinate c is read from where each block sits
 * against the reading line (choreo.ts), so stage, ledger and passbook can never disagree, and
 * scrolling up rebuilds every earlier state. One ground throughout; only the light moves.
 * Reduced motion gets the same chapters as still sections.
 */
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
} from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import type { Product, Variant } from "@/core/domain/catalog";
import { formatGrams, formatINR } from "@/core/domain/format";
import type { Breakup } from "@/core/domain/pricing";
import { convert } from "@/core/domain/scheme";
import type { Milligrams, Paise, PaisePerGram } from "@/core/domain/units";
import { ledgerRows } from "@/features/pricing/Ledger";
import { useReducedMotion } from "@/features/viewer/useReducedMotion";
import { cn } from "@/lib/cn";
import { Rolling } from "@/ui/Rolling";
import {
  CHAPTERS,
  coinsAt,
  GLOW,
  MERGE,
  PRICE_STEPS,
  priceStepAt,
  smooth,
  type PriceStep,
} from "./choreo";
import type { PieceKey, ScenePiece } from "./Scene";

type SceneComponent = (typeof import("./Scene"))["default"];

export interface ExhibitionData {
  designs: number;
  rateLine: string | undefined;
  pieces: Record<PieceKey, ScenePiece>;
  coin: ScenePiece;
  categories: { slug: string; title: string; count: number }[];
  craft: { name: string; slug: string; story: string; netWeight: Milligrams; purityLabel: string };
  price:
    | {
        name: string;
        slug: string;
        breakup: Breakup;
        making: Product["making"];
        stones: Variant["stones"];
        purity: Variant["purity"];
      }
    | undefined;
  plan:
    | {
        id: string;
        name: string;
        months: number;
        bonus: number;
        instalment: Paise;
        rate: PaisePerGram;
        purityLabel: string;
      }
    | undefined;
  reward: { name: string; slug: string; price: Paise } | undefined;
}

const IDS = ["house", "collection", "craft", "price", "savings"] as const;
const LABELS = ["The house", "The collection", "Craft", "The price", "Savings"];
const HEADER = 64;

const WIDE = "(min-width: 1024px)";
function useWide() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

const PRESENCE_EVENTS = [
  "pointerdown",
  "pointermove",
  "touchstart",
  "keydown",
  "wheel",
  "scroll",
] as const;

/** True after the first sign of a person (input or scroll). Stays false for a page nobody touches. */
function useVisitorPresent() {
  const [present, setPresent] = useState(false);
  useEffect(() => {
    if (present) return;
    const on = () => setPresent(true);
    for (const e of PRESENCE_EVENTS) window.addEventListener(e, on, { once: true, passive: true });
    return () => {
      for (const e of PRESENCE_EVENTS) window.removeEventListener(e, on);
    };
  }, [present]);
  return present;
}

export function Exhibition({ data }: { data: ExhibitionData }) {
  const reduced = useReducedMotion();
  if (reduced) return <StillExhibition data={data} />;
  return <Pinned data={data} />;
}

function Pinned({ data }: { data: ExhibitionData }) {
  const wide = useWide();
  const stage = useRef<HTMLDivElement>(null);
  const blocks = useRef<(HTMLElement | null)[]>([]);
  const chapter = useMotionValue(0);
  const { scrollY } = useScroll();

  // c from the text: which block is on the reading line, and how far through it.
  const measure = () => {
    const st = stage.current;
    const top = HEADER + (window.matchMedia(WIDE).matches || !st ? 0 : st.offsetHeight);
    const line = top + (window.innerHeight - top) / 2;
    let c = 0;
    for (let i = 0; i < CHAPTERS; i++) {
      const el = blocks.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (line < r.top) break;
      c = i + Math.min(1, (line - r.top) / Math.max(1, r.height));
    }
    chapter.set(Math.max(0, Math.min(CHAPTERS, c)));
  };
  useMotionValueEvent(scrollY, "change", measure);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [ready, setReady] = useState(false);
  // The 3D scene is a 1 MB chunk of three.js. The poster image above already shows the same
  // piece, so the scene mounts only once someone scrolls, touches or presses a key.
  const present = useVisitorPresent();
  const [Scene, setScene] = useState<ComponentType<ComponentProps<SceneComponent>> | null>(null);
  useEffect(() => {
    if (!present) return;
    let live = true;
    // A plain import() keeps the chunk off the page until now. next/dynamic would still list it
    // among the page's scripts and download it up front.
    void import("./Scene").then((m) => {
      if (live) setScene(() => m.default);
    });
    return () => {
      live = false;
    };
  }, [present]);
  const [active, setActive] = useState(0);
  const [step, setStep] = useState<PriceStep | "whole">("whole");
  const coinsTotal = data.plan ? data.plan.months + data.plan.bonus : 0;
  const [coins, setCoins] = useState(0);
  const [spent, setSpent] = useState(false);
  useMotionValueEvent(chapter, "change", (c) => {
    setActive(Math.min(CHAPTERS - 1, Math.floor(c)));
    setStep(priceStepAt(c - 3));
    setCoins(coinsAt(c - 4, coinsTotal));
    setSpent(c - 4 >= MERGE[0] + 0.06);
  });

  // The light is the only thing that changes between chapters.
  const gx = useTransform(
    chapter,
    GLOW.at,
    GLOW.x.map((v) => `${v}%`),
  );
  const gy = useTransform(
    chapter,
    GLOW.at,
    GLOW.y.map((v) => `${v}%`),
  );
  const go = useTransform(chapter, GLOW.at, GLOW.o);
  const fill = useTransform(chapter, [0.5, CHAPTERS - 0.5], ["0%", "100%"]);

  const goTo = (i: number) =>
    blocks.current[i]?.scrollIntoView({ behavior: "smooth", block: wide ? "center" : "end" });

  return (
    <section
      aria-label="The Swarna exhibition"
      className="relative bg-espresso text-ivory [--ex-muted:rgb(243_236_224/0.66)]"
    >
      <div className="lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {/* The stage: pinned for the whole story. */}
        <div
          ref={stage}
          className="sticky top-16 z-10 h-[46svh] overflow-hidden bg-espresso lg:col-start-2 lg:row-start-1 lg:h-[calc(100svh-4rem)] lg:self-start"
        >
          <motion.div
            aria-hidden
            style={{ opacity: go, ["--gx" as string]: gx, ["--gy" as string]: gy }}
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_60%_at_var(--gx)_var(--gy),rgba(214,176,112,0.24),transparent_72%)]"
          />
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-0 transition-opacity duration-700",
              ready ? "opacity-0" : "opacity-100",
            )}
          >
            <Image
              src="/renders/utsav-kundan-choker.webp"
              alt=""
              fill
              loading="eager"
              fetchPriority="high"
              sizes="(min-width:1024px) 60vw, 100vw"
              className="object-contain p-[10%]"
            />
          </div>
          {Scene ? (
            <Scene
              chapter={chapter}
              pieces={data.pieces}
              coin={data.coin}
              coins={coinsTotal}
              layout={wide ? "wide" : "tall"}
              reduced={false}
              onReady={() => setTimeout(() => setReady(true), 400)}
            />
          ) : null}

          <p
            aria-hidden
            className="pointer-events-none absolute top-3 left-4 text-xs text-ivory/45 sm:left-6 lg:top-5"
          >
            Drag to turn
          </p>

          {/* Chapter index: where you are, and a way to jump. */}
          <nav
            aria-label="Exhibition chapters"
            className="absolute inset-x-4 bottom-3 sm:inset-x-6 lg:bottom-6"
          >
            <div aria-hidden className="mb-2 h-px bg-ivory/12">
              <motion.div style={{ width: fill }} className="h-px bg-champagne/80" />
            </div>
            <ol className="flex justify-between gap-2 text-[0.6875rem] tracking-[0.08em] text-ivory/50 sm:text-xs">
              {IDS.map((id, i) => (
                <li key={id}>
                  <button
                    onClick={() => goTo(i)}
                    aria-current={active === i ? "step" : undefined}
                    className={cn(
                      "py-1 transition-colors duration-300 hover:text-ivory",
                      active === i && "text-ivory",
                    )}
                  >
                    <span className="num">0{i + 1}</span>
                    <span className="ml-1.5 hidden sm:inline">{LABELS[i]}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <a
            href="#shop"
            className="absolute top-3 right-4 rounded-full border border-ivory/20 bg-espresso/70 px-3 py-1.5 backdrop-blur-sm text-xs text-ivory/80 transition-colors hover:border-ivory/60 hover:text-ivory sm:right-6 lg:top-5"
          >
            Skip to the shop
          </a>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-espresso to-transparent lg:hidden"
          />
        </div>

        {/* The story: native scroll. Each block's light follows its distance from the reading line. */}
        <div className="relative lg:col-start-1 lg:row-start-1">
          {[
            <HouseText key="h" data={data} onNext={() => goTo(1)} />,
            <CollectionText key="c" data={data} />,
            <CraftText key="k" data={data} />,
            <PriceText key="p" data={data} step={step} />,
            <SavingsText key="s" data={data} coins={coins} spent={spent} />,
          ].map((body, i) => (
            <Block
              key={IDS[i]}
              i={i}
              id={IDS[i]!}
              chapter={chapter}
              ref={(el) => void (blocks.current[i] = el)}
            >
              {body}
            </Block>
          ))}
          {/* Room for the last chapter to finish on the stage before the shop arrives. */}
          <div aria-hidden className="h-[30svh] lg:h-[40svh]" />
        </div>
      </div>
    </section>
  );
}

/** Chapters that build step by step on the stage (price, savings) hold their text in place on
 *  wide screens while the scroll plays them out; the others pass by at reading pace. */
const HOLD = new Set([3, 4]);

function Block({
  i,
  id,
  chapter,
  children,
  ref,
}: {
  i: number;
  id: string;
  chapter: MotionValue<number>;
  children: ReactNode;
  ref: (el: HTMLElement | null) => void;
}) {
  const hold = HOLD.has(i);
  // Full strength while it is the chapter on stage, dimming (never vanishing) as it leaves.
  const opacity = useTransform(
    chapter,
    (c) => 1 - 0.72 * smooth(hold ? 0.42 : 0.3, hold ? 0.62 : 0.62, Math.abs(c - (i + 0.5))),
  );
  const pad = "px-4 sm:px-6 lg:pr-12 lg:pl-[max(1.5rem,calc((100vw-1320px)/2+1.5rem))]";
  return (
    <section
      ref={ref}
      id={id}
      aria-label={LABELS[i]}
      className={cn(
        "scroll-mt-16",
        hold
          ? "lg:h-[190svh]"
          : "flex min-h-[calc(54svh-4rem)] items-center py-12 lg:min-h-[calc(100svh-4rem)] lg:py-16",
        !hold && pad,
      )}
    >
      {hold ? (
        <div
          className={cn(
            "flex min-h-[calc(54svh-4rem)] items-center py-12 lg:sticky lg:top-16 lg:h-[calc(100svh-4rem)] lg:min-h-0 lg:py-10",
            pad,
          )}
        >
          <motion.div style={{ opacity }} className="w-full max-w-[32rem]">
            {children}
          </motion.div>
        </div>
      ) : (
        <motion.div style={{ opacity }} className="w-full max-w-[32rem]">
          {children}
        </motion.div>
      )}
    </section>
  );
}

const muted = "text-[color:var(--ex-muted)]";
const Eyebrow = ({ n, children }: { n: number; children: ReactNode }) => (
  <p className={cn("num text-[0.75rem] tracking-[0.14em] uppercase", muted)}>
    0{n}{" "}
    <span
      aria-hidden
      className="mx-1.5 inline-block h-px w-6 translate-y-[-3px] bg-current opacity-50"
    />{" "}
    {children}
  </p>
);

function HouseText({ data, onNext }: { data: ExhibitionData; onNext: () => void }) {
  return (
    <div>
      <Eyebrow n={1}>A modern Indian jewellery house</Eyebrow>
      <h1 className="mt-4 font-display text-[clamp(2.6rem,1.2rem+3.9vw,5rem)] leading-[0.98] tracking-[-0.015em] lg:mt-6">
        Gold for every <em className="whitespace-nowrap text-champagne italic">chapter.</em>
      </h1>
      <p
        className={cn(
          "mt-4 max-w-[38ch] text-[1.0625rem] leading-relaxed lg:mt-6 lg:text-lg",
          muted,
        )}
      >
        Kundan for the wedding, hoops for the Monday after. {data.designs} designs in gold, silver
        and platinum, each priced live from today&apos;s rate.
      </p>
      <div className="mt-6 flex flex-wrap gap-3 lg:mt-8">
        <Link
          href="/jewellery"
          className="cursor-default inline-flex h-12 items-center gap-2 rounded-xs bg-champagne px-5 font-medium text-espresso transition-colors hover:bg-ivory"
        >
          Explore jewellery <ArrowRight className="size-4" />
        </Link>
        <Link
          href="/collections"
          className="cursor-default inline-flex h-12 items-center rounded-xs border border-current/35 px-5 font-medium transition-colors hover:border-current"
        >
          Discover collections
        </Link>
      </div>
      {data.rateLine ? (
        <p className={cn("mt-6 text-sm", muted)}>
          <span
            aria-hidden
            className="mr-2 inline-block size-1.5 translate-y-[-2px] rounded-full bg-champagne"
          />
          {data.rateLine}
        </p>
      ) : null}
      <button
        onClick={onNext}
        className={cn(
          "mt-6 hidden items-center gap-2 text-sm transition-colors hover:text-current lg:inline-flex",
          muted,
        )}
      >
        <ArrowDown className="size-4" /> Scroll to walk through the house
      </button>
    </div>
  );
}

function CollectionText({ data }: { data: ExhibitionData }) {
  return (
    <div>
      <Eyebrow n={2}>The collection</Eyebrow>
      <h2 className="mt-3 max-w-[14ch] font-display text-[clamp(2rem,1.3rem+2.4vw,3.4rem)] leading-[1.04] lg:mt-6">
        From the everyday to the once-in-a-lifetime.
      </h2>
      <ul className="mt-5 grid max-w-[26rem] grid-cols-2 gap-x-6 border-t border-current/15 lg:mt-8">
        {data.categories.map((c) => (
          <li key={c.slug}>
            <Link
              href={`/jewellery/${c.slug}`}
              className="group flex items-baseline justify-between border-b border-current/15 py-2.5 lg:py-3"
            >
              <span className="transition-transform duration-300 group-hover:translate-x-1">
                {c.title}
              </span>
              <span className={cn("num text-sm", muted)}>{c.count}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href="/jewellery"
        className="mt-6 inline-flex items-center gap-2 border-b border-current pb-1 font-medium lg:mt-8"
      >
        Browse all {data.designs} designs <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}

function CraftText({ data }: { data: ExhibitionData }) {
  const c = data.craft;
  return (
    <div>
      <Eyebrow n={3}>Craft</Eyebrow>
      <h2 className="mt-4 font-display text-[clamp(2.4rem,1.4rem+3.4vw,4.6rem)] leading-none italic lg:mt-6">
        Look closer.
      </h2>
      <p className={cn("mt-4 max-w-[40ch] leading-relaxed lg:mt-6", muted)}>{c.story}</p>
      <dl className="mt-5 grid max-w-[28rem] grid-cols-[auto_1fr] gap-x-6 gap-y-3 border-t border-current/15 pt-5 text-sm lg:mt-8">
        <dt className="num text-champagne">{c.purityLabel}</dt>
        <dd className={muted}>BIS hallmarked, with a unique HUID you can check yourself.</dd>
        <dt className="num text-champagne">{formatGrams(c.netWeight)}</dt>
        <dd className={muted}>
          Net weight of the metal, to the milligram. That is what the gold rate applies to.
        </dd>
        <dt className="num text-champagne">Stones</dt>
        <dd className={muted}>
          Priced one by one, by their own weight and grade, never at the gold rate.
        </dd>
      </dl>
      <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 lg:mt-8">
        <Link
          href={`/p/${c.slug}`}
          className="inline-flex items-center gap-2 border-b border-current pb-1 font-medium"
        >
          See the {c.name.toLowerCase()} <ArrowRight className="size-4" />
        </Link>
        <Link
          href="/help/craftsmanship"
          className={cn("inline-flex items-center gap-2 pb-1 hover:text-current", muted)}
        >
          How we make it
        </Link>
      </div>
    </div>
  );
}

function PriceText({
  data,
  step,
  still,
}: {
  data: ExhibitionData;
  step: PriceStep | "whole";
  still?: boolean;
}) {
  const pr = data.price;
  if (!pr) return null;
  const rows = ledgerRows(
    pr.breakup,
    { making: pr.making },
    { stones: pr.stones, purity: pr.purity },
  );
  const order = PRICE_STEPS.map((s) => s.step);
  const reached = still ? order.length : step === "whole" ? 0 : order.indexOf(step) + 1;
  const stepOf = (key: string): PriceStep =>
    key === "metal"
      ? "metal"
      : key === "making"
        ? "making"
        : key === "stones"
          ? "stones"
          : key === "other"
            ? "hallmark"
            : key === "gst"
              ? "gst"
              : key.startsWith("d-")
                ? "gst"
                : "total";
  const shown = rows.filter((r) => order.indexOf(stepOf(r.key)) < reached);
  const current = rows.filter((r) => order.indexOf(stepOf(r.key)) === reached - 1);
  const running = shown.reduce((s, r) => s + (r.sign === "−" ? -r.amount : r.amount), 0);
  const atTotal = reached >= order.length;
  return (
    <div>
      <Eyebrow n={4}>The price</Eyebrow>
      <h2 className="mt-4 font-display text-[clamp(2rem,1.3rem+2.4vw,3.4rem)] leading-[1.04] lg:mt-6">
        Every rupee, shown.
      </h2>
      <p className={cn("mt-3 max-w-[40ch] leading-relaxed lg:mt-4", muted)}>
        The {pr.name.toLowerCase()} at today&apos;s rate, worked out by the same engine that prices
        your bag.
      </p>
      <dl className="mt-5 max-w-[28rem] border-t border-current/15">
        {rows.map((r) => {
          const on = shown.includes(r);
          const now = current.includes(r) && !atTotal;
          return (
            <div
              key={r.key}
              style={{ gridTemplateRows: on ? "1fr" : "0fr" }}
              className={cn(
                "grid grid-cols-[1fr_auto] items-baseline gap-x-6 transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                on ? "border-b border-current/15 opacity-100" : "opacity-0",
              )}
            >
              {/* One wrapper level only: a definition list allows <div> around dt/dd groups but
                  not a div inside a div, which breaks the accessibility tree agents read. The
                  padding lives in an inner block so each row can still collapse to zero height. */}
              <dt className="min-h-0 overflow-hidden">
                <div className="py-2">
                  <span className={now ? "font-medium" : undefined}>{r.label}</span>
                  {r.working ? (
                    <span className={cn("num block text-sm", muted)}>{r.working}</span>
                  ) : null}
                </div>
              </dt>
              <dd className="min-h-0 overflow-hidden">
                <div className="num py-2 text-right">
                  {r.sign === "−" ? "−" : ""}
                  {formatINR(r.amount, { paise: r.key === "gst" || r.key === "round" })}
                </div>
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="mt-4 flex max-w-[28rem] items-baseline justify-between gap-6">
        <span className={muted}>{atTotal ? "You pay, incl. GST" : "So far"}</span>
        <span
          className={cn(
            "num font-medium leading-none tracking-[-0.02em]",
            atTotal ? "text-[2.25rem]" : "text-[1.5rem]",
          )}
        >
          <Rolling
            value={atTotal ? pr.breakup.total : running}
            format={(v) => formatINR(v as Paise)}
            ms={420}
          />
        </span>
      </div>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
        <Link
          href={`/p/${pr.slug}`}
          className="inline-flex items-center gap-2 border-b border-current pb-1 font-medium"
        >
          Open its live breakup <ArrowRight className="size-4" />
        </Link>
        <Link href="/rates" className={cn("pb-1 hover:text-current", muted)}>
          Today&apos;s rates
        </Link>
      </div>
    </div>
  );
}

function SavingsText({
  data,
  coins,
  spent,
  still,
}: {
  data: ExhibitionData;
  coins: number;
  spent: boolean;
  still?: boolean;
}) {
  const pl = data.plan;
  if (!pl) return null;
  const n = pl.months + pl.bonus;
  const landed = still ? n : coins;
  const paidMonths = Math.min(landed, pl.months);
  const paid = (paidMonths * pl.instalment) as Paise;
  const mgEach = convert(pl.instalment, pl.rate).mg;
  const grams = (mgEach * landed) as Milligrams;
  const value = (landed * pl.instalment) as Paise;
  const done = still || spent;
  return (
    <div>
      <Eyebrow n={5}>Gold savings</Eyebrow>
      <h2 className="mt-4 text-[clamp(1.9rem,1.2rem+2.3vw,3.1rem)] leading-[1.02] font-semibold tracking-[-0.025em] lg:mt-6">
        Pay a little each month. <span className="text-champagne">Buy when it&apos;s time.</span>
      </h2>
      <p className={cn("mt-3 max-w-[42ch] leading-relaxed lg:mt-4", muted)}>
        {pl.name}: {formatINR(pl.instalment)} a month for {pl.months} months
        {pl.bonus ? `, and the store adds month ${pl.months + 1}` : ""}. At maturity the balance
        goes towards jewellery.
      </p>

      <div className="mt-5 max-w-[28rem] rounded-xs border border-ivory/15 bg-ivory/[0.04] p-3 sm:p-4 lg:mt-7">
        <ol
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
          aria-label={`${landed} of ${n} instalments`}
        >
          {Array.from({ length: n }, (_, k) => (
            <li
              key={k}
              className={cn(
                "h-7 rounded-[2px] border transition-colors duration-300",
                k < landed
                  ? k >= pl.months
                    ? "border-champagne bg-champagne/30"
                    : "border-champagne bg-champagne"
                  : "border-ivory/15",
              )}
              title={k >= pl.months ? "Store's month" : `Month ${k + 1}`}
            />
          ))}
        </ol>
        <div className={cn("mt-1.5 flex justify-between text-[0.6875rem]", muted)}>
          <span>Month 1</span>
          {pl.bonus ? <span>Month {n}, on the store</span> : <span>Month {n}</span>}
        </div>
        <dl className="mt-2 grid grid-cols-2 gap-3 text-sm sm:mt-3">
          <div>
            <dt className={muted}>You&apos;ve paid</dt>
            <dd className="num text-lg font-semibold">
              <Rolling value={paid} format={(v) => formatINR(v as Paise)} ms={300} />
            </dd>
          </div>
          <div>
            <dt className={muted}>≈ {pl.purityLabel} at today&apos;s rate</dt>
            <dd className="num text-lg font-semibold text-champagne">{formatGrams(grams)}</dd>
          </div>
        </dl>
        <p
          className={cn(
            "mt-3 border-t border-current/15 pt-3 text-sm transition-opacity duration-500",
            done && data.reward ? "opacity-100" : "opacity-0",
          )}
          aria-live="polite"
        >
          {data.reward ? (
            <>
              Redeemed: <strong className="font-semibold">{formatINR(value)}</strong> towards the{" "}
              <Link href={`/p/${data.reward.slug}`} className="underline underline-offset-2">
                {data.reward.name.toLowerCase()}
              </Link>
              , priced today at {formatINR(data.reward.price)}.
            </>
          ) : null}
        </p>
      </div>
      <p className={cn("mt-3 max-w-[44ch] text-xs leading-relaxed", muted)}>
        Illustration at today&apos;s simulated rate. Each month buys at that day&apos;s rate, so
        grams will differ. A plan is an advance towards jewellery, not a deposit, and promises no
        return.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link
          href="/schemes"
          className="cursor-default inline-flex h-11 items-center gap-2 rounded-xs bg-champagne px-5 font-medium text-espresso transition-colors hover:bg-ivory"
        >
          Explore savings plans <ArrowRight className="size-4" />
        </Link>
        <Link
          href={`/schemes/join/${pl.id}?amount=${pl.instalment / 100}&tenure=${pl.months}`}
          className="cursor-default inline-flex h-11 items-center rounded-xs border border-ivory/30 px-5 font-medium transition-colors hover:border-ivory"
        >
          Join {pl.name}
        </Link>
      </div>
    </div>
  );
}

/** Reduced motion: the same five chapters as still sections, each with its rendered piece. */
function StillExhibition({ data }: { data: ExhibitionData }) {
  const scenes: { img: string; alt: string; body: ReactNode }[] = [
    {
      img: "/renders/utsav-kundan-choker.webp",
      alt: "Utsav kundan choker",
      body: (
        <HouseText
          data={data}
          onNext={() => document.getElementById("collection")?.scrollIntoView()}
        />
      ),
    },
    {
      img: "/renders/taara-halo-ring-side.webp",
      alt: "Taara halo ring",
      body: <CollectionText data={data} />,
    },
    {
      img: "/renders/utsav-kundan-choker-macro.webp",
      alt: "Kundan stones, close up",
      body: <CraftText data={data} />,
    },
    {
      img: "/renders/kamal-ruby-cocktail-ring.webp",
      alt: "Kamal ruby cocktail ring",
      body: <PriceText data={data} step="total" still />,
    },
    {
      img: `/renders/${data.reward?.slug ?? "utsav-carved-kada"}.webp`,
      alt: data.reward?.name ?? "Utsav carved kada",
      body: <SavingsText data={data} coins={99} spent still />,
    },
  ];
  return (
    <div
      aria-label="The Swarna exhibition"
      className="bg-espresso text-ivory [--ex-muted:rgb(243_236_224/0.66)]"
    >
      {scenes.map((s, i) => (
        <section
          key={IDS[i]}
          id={IDS[i]}
          className="scroll-mt-16 border-b border-ivory/10 last:border-0"
        >
          <div className="mx-auto grid max-w-[1320px] items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-20">
            <div>{s.body}</div>
            <div className="relative aspect-square">
              <Image
                src={s.img}
                alt={s.alt}
                fill
                sizes="(min-width:1024px) 58vw, 100vw"
                className="object-contain"
              />
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
