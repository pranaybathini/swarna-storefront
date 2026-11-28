import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { HELP, helpBySlug } from "@/features/help/content";

/** Unknown slugs render on request (and 404), so the page opts out of the instant-shell check. */
export const instant = false;

export function generateStaticParams() {
  return HELP.map((h) => ({ slug: h.slug }));
}

export async function generateMetadata({ params }: PageProps<"/help/[slug]">): Promise<Metadata> {
  const h = helpBySlug((await params).slug);
  return { title: h?.title ?? "Help", description: h?.lede };
}

export default async function Page({ params }: PageProps<"/help/[slug]">) {
  const page = helpBySlug((await params).slug);
  if (!page) notFound();
  const siblings = HELP.filter((h) => h.group === page.group);
  return (
    <div className="mx-auto grid max-w-[1320px] gap-12 px-4 pt-12 pb-24 sm:px-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-20 lg:pt-16">
      <nav aria-label={page.group} className="order-last lg:order-none">
        <p className="text-sm text-muted">{page.group}</p>
        <ul className="mt-3 space-y-1 border-l border-hairline">
          {siblings.map((h) => (
            <li key={h.slug}>
              <Link
                href={`/help/${h.slug}`}
                aria-current={h.slug === page.slug ? "page" : undefined}
                className="-ml-px block border-l border-transparent py-1 pl-4 text-[0.9375rem] text-muted hover:text-ink aria-[current=page]:border-ink aria-[current=page]:text-ink"
              >
                {h.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <article className="max-w-[68ch]">
        <h1 className="font-display text-display-l">{page.title}</h1>
        <p className="mt-4 text-body-l text-muted">{page.lede}</p>
        {page.sections.map((s) => (
          <section
            key={s.h}
            id={s.h
              .toLowerCase()
              .replace(/[^a-z]+/g, "-")
              .replace(/^-|-$/g, "")}
            className="mt-10 scroll-mt-28"
          >
            <h2 className="text-h3 font-display">{s.h}</h2>
            {s.p.map((p) => (
              <p key={p} className="mt-3 leading-relaxed">
                {p}
              </p>
            ))}
          </section>
        ))}
        {page.links?.length ? (
          <ul className="mt-12 flex flex-wrap gap-3 border-t border-hairline pt-6">
            {page.links.map(([l, h]) => (
              <li key={h}>
                <Link href={h} className="btn btn-secondary">
                  {l} <ArrowRight className="size-4" />
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </article>
    </div>
  );
}
