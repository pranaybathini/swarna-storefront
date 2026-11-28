import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { collections } from "@seed/catalog";
import { Listing } from "@/features/catalog/Listing";
import { serverCall } from "@/server/data";

export function generateStaticParams() {
  return collections.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = collections.find((x) => x.slug === slug);
  return { title: c ? `${c.name} collection` : "Collection", description: c?.blurb };
}

export default function Page({ params }: PageProps<"/collections/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-40 max-w-[1320px]" />}>
      <CollectionListing params={params} />
    </Suspense>
  );
}

async function CollectionListing({
  params,
}: {
  params: PageProps<"/collections/[slug]">["params"];
}) {
  const { slug } = await params;
  const c = collections.find((x) => x.slug === slug);
  if (!c) notFound();
  const initial = await serverCall("catalog.list", { collection: c.slug });
  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
      <header className="pt-10">
        <h1 className="font-display text-display-l">{c.name} collection</h1>
        <p className="mt-2 max-w-[48ch] text-body-l text-muted">{c.blurb}</p>
      </header>
      <Suspense>
        <Listing scope={{ collection: c.slug }} initial={initial.ok ? initial.value : undefined} />
      </Suspense>
    </div>
  );
}
