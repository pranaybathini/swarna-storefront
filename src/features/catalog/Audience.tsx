import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { serverCall } from "@/server/data";
import { Listing, type ListingScope } from "./Listing";

export interface AudienceCopy {
  eyebrow: string;
  title: string;
  blurb: string;
  gender: NonNullable<ListingScope["audience"]>;
  /** Renders shown in the header still life, by product id. */
  hero: string[];
  /** Category shortcuts: [label, category slug]. */
  shortcuts: [string, string][];
}

/** The Men's and Women's collections: a short editorial head, then the live listing scoped to them. */
export async function Audience({ copy }: { copy: AudienceCopy }) {
  const scope: ListingScope = { audience: copy.gender };
  const initial = await serverCall("catalog.list", scope);
  const total = initial.ok ? initial.value.total : 0;
  const g = copy.gender.join(",");
  return (
    <>
      <section className="relative overflow-hidden border-b border-hairline bg-espresso text-ivory">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_80%_at_78%_50%,rgba(214,176,112,0.18),transparent_70%)]"
        />
        <div className="relative mx-auto grid max-w-[1320px] items-center gap-8 px-4 py-12 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:py-16">
          <div>
            <p className="text-[0.75rem] tracking-[0.22em] text-ivory/60 uppercase">
              {copy.eyebrow}
            </p>
            <h1 className="mt-4 font-display text-display-xl">{copy.title}</h1>
            <p className="mt-4 max-w-[44ch] text-body-l text-ivory/70">{copy.blurb}</p>
            <ul className="mt-8 flex flex-wrap gap-2 text-sm">
              {copy.shortcuts.map(([label, slug]) => (
                <li key={slug}>
                  <Link
                    href={`/jewellery/${slug}?gender=${g}`}
                    className="cursor-default inline-flex h-9 items-center rounded-full border border-ivory/20 px-4 transition-colors hover:border-ivory/70"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="num mt-6 text-sm text-ivory/55">
              {total} designs, priced live from today&apos;s rate
            </p>
          </div>
          <div aria-hidden className="relative hidden h-72 md:block lg:h-80">
            {copy.hero.slice(0, 3).map((id, i) => (
              <div
                key={id}
                className="absolute aspect-square w-[46%]"
                style={{ left: `${[2, 30, 56][i]}%`, top: `${[14, 0, 22][i]}%` }}
              >
                <Image
                  src={`/renders/${id}.webp`}
                  alt=""
                  fill
                  sizes="22vw"
                  className="object-contain"
                />
              </div>
            ))}
          </div>
        </div>
      </section>
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <Suspense>
          <Listing scope={scope} initial={initial.ok ? initial.value : undefined} />
        </Suspense>
      </div>
    </>
  );
}
