import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { serverCall } from "@/server/data";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "Collections",
  description: "Four Swarna collections: Aangan, Rekha, Utsav and Taara.",
};

/** Each collection gets a still life of its own pieces, lit in its own colour on the house's dark ground. */
const LOOK: Record<string, { glow: string; hero: string; view?: "side" | "macro"; note: string }> =
  {
    aangan: {
      glow: "rgba(214,176,112,0.28)",
      hero: "aangan-plain-bangles",
      view: "side",
      note: "Plain bangles, pearls, the mangalsutra: gold for every day of the year.",
    },
    rekha: {
      glow: "rgba(200,205,214,0.18)",
      hero: "rekha-bar-necklace",
      note: "Bars, hoops and stacking bands in 18K, built to be worn with a work shirt.",
    },
    utsav: {
      glow: "rgba(155,44,36,0.32)",
      hero: "utsav-kundan-choker",
      view: "macro",
      note: "Kundan, polki and temple work in 22K, made by hand for the wedding season.",
    },
    taara: {
      glow: "rgba(120,150,210,0.22)",
      hero: "taara-halo-ring",
      view: "macro",
      note: "IGI-certified diamonds in clean settings: solitaires, halos and line necklaces.",
    },
  };

export default async function Page() {
  const tax = await serverCall("catalog.taxonomy", {});
  const cols = tax.ok ? tax.value.collections : [];
  const lists = await Promise.all(
    cols.map((c) =>
      serverCall("catalog.list", { collection: c.slug, sort: "popular", pageSize: 3 }),
    ),
  );
  return (
    <div className="mx-auto max-w-[1320px] px-4 pt-12 pb-24 sm:px-6 lg:pt-16">
      <h1 className="font-display text-display-xl">Collections</h1>
      <p className="mt-3 max-w-[52ch] text-body-l text-muted">
        Four families of design, from the courtyard heirloom to the single clean line.
      </p>
      <ul className="mt-12 space-y-6">
        {cols.map((c, i) => {
          const look = LOOK[c.slug] ?? { glow: "rgba(214,176,112,0.2)", hero: "", note: "" };
          const items = lists[i]?.ok ? lists[i].value.items : [];
          const total = lists[i]?.ok ? lists[i].value.total : 0;
          return (
            <li key={c.id}>
              <Link
                href={`/collections/${c.slug}`}
                className="group relative grid overflow-hidden rounded-xs border border-ivory/10 bg-espresso text-ivory transition-colors hover:border-ivory/25 md:grid-cols-2"
              >
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `radial-gradient(55% 75% at ${i % 2 ? "75%" : "25%"} 50%, ${look.glow}, transparent 70%)`,
                  }}
                />
                <div
                  className={cn(
                    "relative aspect-[4/3] md:aspect-auto md:min-h-[24rem]",
                    i % 2 && "md:order-last",
                  )}
                >
                  {look.hero ? (
                    <Image
                      src={`/renders/${look.hero}${look.view ? `-${look.view}` : ""}.webp`}
                      alt=""
                      fill
                      sizes="(min-width:768px) 50vw, 100vw"
                      className="object-contain p-[8%] transition-transform duration-[480ms] ease-[var(--ease-settle)] group-hover:scale-[1.04]"
                    />
                  ) : null}
                </div>
                <div className="relative flex flex-col justify-between gap-8 p-8 sm:p-12">
                  <div>
                    <p className="num text-[0.75rem] tracking-[0.2em] text-ivory/50 uppercase">
                      0{i + 1} · Collection
                    </p>
                    <h2 className="mt-3 font-display text-display-l">{c.name}</h2>
                    <p className="mt-3 max-w-[38ch] text-body-l text-ivory/80">{c.blurb}</p>
                    <p className="mt-2 max-w-[42ch] text-sm leading-relaxed text-ivory/55">
                      {look.note}
                    </p>
                  </div>
                  <div>
                    <ul className="flex gap-3" aria-label={`From ${c.name}`}>
                      {items.map((x) => (
                        <li
                          key={x.id}
                          className="relative size-20 rounded-xs border border-ivory/10 bg-ivory/[0.04] sm:size-24"
                        >
                          <Image
                            src={`/renders/${x.id}.webp`}
                            alt={x.name}
                            fill
                            sizes="96px"
                            className="object-contain p-2"
                          />
                        </li>
                      ))}
                    </ul>
                    <p className="mt-6 inline-flex items-center gap-2 border-b border-champagne/60 pb-1 font-medium text-champagne">
                      Explore {total} designs{" "}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                    </p>
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
