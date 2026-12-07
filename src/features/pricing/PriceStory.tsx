"use client";
/**
 * The exploded price: Swarna's signature. A full-bleed stage holds the piece while the page
 * scrolls through what the price is made of; the 3D separates the matching part and the ledger
 * builds beside it, line by line, to the total. (Brand guidelines §8, OJS-P1.)
 *
 * Accessibility: the ledger is real DOM text in reading order; the canvas is decorative
 * (role=img with a summary). Reduced motion gets no scroll sequence: the piece rests apart and
 * the whole ledger is shown at once.
 */
import { useMotionValueEvent, useScroll } from "motion/react";
import { ArrowDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState, ViewTransition, type ReactNode } from "react";
import type { Product, Variant } from "@/core/domain/catalog";
import { formatINR } from "@/core/domain/format";
import type { Breakup } from "@/core/domain/pricing";
import type { Paise } from "@/core/domain/units";
import { StoryCanvas, useTurn, type StoryCursor, type StoryStep } from "@/features/viewer";
import { useReducedMotion } from "@/features/viewer/useReducedMotion";
import { cn } from "@/lib/cn";
import { Rolling } from "@/ui/Rolling";
import { ledgerRows } from "./Ledger";

interface Chapter {
  step: StoryStep;
  title: string;
  /** One plain sentence: what this part is and why it costs what it does. */
  says: string;
  rows: ReturnType<typeof ledgerRows>;
}

const ROW_STEP: Record<string, StoryStep> = {
  metal: "metal",
  making: "making",
  stones: "stones",
  other: "hallmark",
  gst: "gst",
  round: "total",
};

function chapters(
  b: Breakup,
  product: Pick<Product, "making">,
  variant: Pick<Variant, "stones" | "purity">,
  metalWord: string,
): Chapter[] {
  const rows = ledgerRows(b, product, variant);
  const at = (s: StoryStep) =>
    rows.filter((r) => (ROW_STEP[r.key] ?? (r.key.startsWith("d-") ? "gst" : "total")) === s);
  const out: Chapter[] = [
    {
      step: "metal",
      title: "The metal",
      says: `You pay for the ${metalWord} by its net weight, at today's rate. Stones are weighed and priced separately.`,
      rows: at("metal"),
    },
    {
      step: "making",
      title: "The making",
      says: "Design, casting, setting and hand-finishing. Charged openly, as a share of the metal or per gram.",
      rows: at("making"),
    },
  ];
  if (at("stones").length)
    out.push({
      step: "stones",
      title: "The stones",
      says: "Priced stone by stone, by their own weight and grade, never by the weight of the gold.",
      rows: at("stones"),
    });
  if (at("hallmark").length)
    out.push({
      step: "hallmark",
      title: "The hallmark",
      says: "A BIS hallmark with a unique HUID, which you can verify yourself in the BIS Care app.",
      rows: at("hallmark"),
    });
  out.push({
    step: "gst",
    title: "The tax",
    says: b.interState
      ? "GST on everything above, as IGST for delivery outside our state."
      : "GST on everything above: half to the centre, half to the state.",
    rows: at("gst"),
  });
  out.push({
    step: "total",
    title: "Your price",
    says: "Nothing else is added at checkout.",
    rows: at("total"),
  });
  return out;
}

export function PriceStory({
  breakup,
  product,
  variant,
  metalWord = "gold",
  intro,
  aside,
  finale,
  label,
  poster,
}: {
  breakup: Breakup | undefined;
  product: Pick<Product, "making" | "model" | "name">;
  variant: Pick<Variant, "stones" | "purity" | "colour">;
  metalWord?: string;
  /** The opening view (name, price, the promise). */
  intro: ReactNode;
  /** Desktop right column, e.g. the purchase panel. */
  aside?: ReactNode;
  /** Shown under the total in the last chapter (e.g. Add to bag). */
  finale?: ReactNode;
  label: string;
  /** The listing render and its shared-element name: the card the visitor clicked morphs into
   *  this spot, and the live 3D takes over once it has drawn. */
  poster?: { src: string; name: string } | undefined;
}) {
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);
  const onReady = () => setTimeout(() => setReady(true), 700);
  const posterEl = poster ? (
    <ViewTransition name={poster.name} share="morph" default="none">
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-[calc(2.5rem+23%)] left-1/2 aspect-[4/5] h-[36%] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-[480ms] lg:top-1/2 lg:h-[40%]",
          ready && "opacity-0",
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- same URL the card used, so the morph has no reload */}
        <img src={poster.src} alt="" className="size-full object-contain p-[9%]" />
      </div>
    </ViewTransition>
  ) : null;
  const section = useRef<HTMLElement>(null);
  const list = useMemo(
    () => (breakup ? chapters(breakup, product, variant, metalWord) : []),
    [breakup, product, variant, metalWord],
  );
  const n = list.length + 1; // + the intro
  const [active, setActive] = useState(0);
  const cursor = useRef<StoryCursor>({ step: "whole" });
  const { turnRef, bind } = useTurn();
  const step: StoryStep = reduced
    ? list.some((c) => c.step === "stones")
      ? "stones"
      : "making"
    : active === 0
      ? "whole"
      : (list[active - 1]?.step ?? "whole");
  useEffect(() => {
    cursor.current.step = step;
  }, [step]);

  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    // The first and last chapters get a little more room than the middle ones.
    const i = Math.min(n - 1, Math.max(0, Math.floor(p * (n - 0.15) + 0.08)));
    if (i !== active) setActive(i);
  });

  const go = (i: number) => {
    const el = section.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    window.scrollTo({
      top: top + (span * (i + 0.15)) / (n - 0.15),
      behavior: reduced ? "auto" : "smooth",
    });
  };

  const total = breakup?.total ?? (0 as Paise);
  let running = 0;
  const shown = list.slice(0, Math.max(0, active)).flatMap((c) => c.rows);
  for (const r of shown) running += r.sign === "−" ? -r.amount : r.amount;
  const chapter = active > 0 ? list[active - 1] : undefined;
  const atTotal = chapter?.step === "total";

  const ledger = (all: boolean) => (
    <dl className="divide-y divide-hairline border-y border-hairline">
      {list.flatMap((c, ci) =>
        c.rows.map((r) => {
          const state = all
            ? "past"
            : ci + 1 < active
              ? "past"
              : ci + 1 === active
                ? "now"
                : "next";
          if (state === "next") return null;
          return (
            <div
              key={r.key}
              className={cn(
                "grid grid-cols-[1fr_auto] items-baseline gap-x-6 py-2 transition-colors duration-[240ms]",
                state === "now" ? "text-ink" : "text-muted",
              )}
            >
              <dt className="min-w-0">
                <span>{r.label}</span>
                {r.working ? (
                  <span className="num block text-sm text-muted">{r.working}</span>
                ) : null}
              </dt>
              <dd className={cn("num text-right", state === "now" && "font-medium")}>
                {r.sign === "−" ? "−" : r.key === "round" ? "+" : ""}
                {formatINR(r.amount, { paise: r.key === "gst" || r.key === "round" })}
              </dd>
            </div>
          );
        }),
      )}
    </dl>
  );

  if (reduced) {
    return (
      <section aria-label="Price, taken apart" className="jaali relative bg-surface">
        <div className="mx-auto grid max-w-[1320px] gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)_minmax(0,20rem)]">
          <div>
            {intro}
            <div className="mt-8">{ledger(true)}</div>
            {finale}
          </div>
          <div className="aspect-square lg:aspect-auto lg:min-h-[32rem]">
            <StoryCanvas
              recipe={product.model}
              purity={variant.purity}
              colour={variant.colour}
              cursor={cursor}
              turnRef={turnRef}
              label={label}
            />
          </div>
          {aside ? <div className="hidden lg:block">{aside}</div> : null}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={section}
      aria-label="Price, taken apart"
      className="relative"
      style={{ height: `${60 + n * 62}svh` }}
    >
      <div
        {...bind}
        className="jaali sticky top-16 h-[calc(100svh-4rem)] cursor-grab touch-pan-y overflow-hidden bg-surface active:cursor-grabbing"
      >
        {posterEl}
        <StoryCanvas
          onReady={onReady}
          recipe={product.model}
          purity={variant.purity}
          colour={variant.colour}
          cursor={cursor}
          turnRef={turnRef}
          label={label}
          className="story-stage"
        />

        <div className="relative mx-auto grid h-full max-w-[1320px] grid-rows-[calc(46%+2.5rem)_1fr] px-4 pb-[4.5rem] sm:px-6 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)_minmax(0,20rem)] lg:grid-rows-1 lg:gap-10 lg:py-10 lg:pb-10">
          <div className="row-start-2 flex min-h-0 flex-col overflow-hidden bg-surface/95 pt-3 pb-3 lg:row-start-1 lg:overflow-visible lg:justify-center lg:bg-transparent lg:p-0">
            {active === 0 ? (
              <div key="intro" className="story-in">
                {intro}
                <button
                  onClick={() => go(1)}
                  className="mt-6 inline-flex items-center gap-2 text-sm text-muted hover:text-ink"
                >
                  <ArrowDown className="size-4" /> Scroll, and we&apos;ll take the price apart
                </button>
              </div>
            ) : (
              <div className="flex min-h-0 flex-col">
                <div key={chapter?.step} className="story-in">
                  <h2 className="font-display text-h3">{chapter?.title}</h2>
                  <p className="mt-1.5 max-w-[34ch] text-muted">{chapter?.says}</p>
                </div>
                <div className="mt-4 hidden min-h-0 overflow-y-auto lg:block">{ledger(false)}</div>
                <div className="mt-3 lg:hidden">
                  {chapter?.rows.map((r) => (
                    <p key={r.key} className="num flex items-baseline justify-between gap-4">
                      <span className="text-sm text-muted">{r.working ?? r.label}</span>
                      <span className="font-medium">
                        {r.sign === "−" ? "−" : ""}
                        {formatINR(r.amount, { paise: r.key === "gst" || r.key === "round" })}
                      </span>
                    </p>
                  ))}
                </div>
                <div
                  className={cn(
                    "mt-auto flex items-baseline justify-between gap-6 pt-4 lg:mt-0",
                    atTotal ? "" : "text-muted",
                  )}
                >
                  <span>{atTotal ? "Total, incl. GST" : "So far"}</span>
                  <span
                    className={cn(
                      "num font-medium leading-none tracking-[-0.02em] text-ink",
                      atTotal ? "text-[2.5rem]" : "text-[1.5rem]",
                    )}
                  >
                    <Rolling
                      value={atTotal ? total : running}
                      format={(v) => formatINR(v as Paise)}
                      ms={420}
                    />
                  </span>
                </div>
                {atTotal ? <div className="story-in mt-5">{finale}</div> : null}
              </div>
            )}
          </div>
          <div className="hidden lg:block" />
          {aside ? (
            <div className="hidden min-h-0 overflow-y-auto lg:flex lg:flex-col lg:justify-center">
              {aside}
            </div>
          ) : null}
        </div>

        <nav
          aria-label="Parts of the price"
          className="absolute inset-x-0 top-3 lg:top-auto lg:bottom-6"
        >
          <ol className="flex justify-center px-2 text-[0.8125rem] sm:gap-1 sm:text-sm">
            {list.map((c, i) => (
              <li key={c.step}>
                <button
                  onClick={() => go(i + 1)}
                  aria-current={active === i + 1 ? "step" : undefined}
                  className={cn(
                    "h-9 rounded-full px-2.5 transition-colors sm:px-3 duration-[240ms]",
                    active === i + 1
                      ? "bg-ink text-bg"
                      : active > i + 1
                        ? "text-ink hover:bg-ink/5"
                        : "text-muted hover:text-ink",
                  )}
                >
                  {c.title.replace(/^The |^Your /, "").replace(/^./, (x) => x.toUpperCase())}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </section>
  );
}
