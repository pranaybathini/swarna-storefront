import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { categories } from "@seed/catalog";
import { Listing } from "@/features/catalog/Listing";
import { serverCall } from "@/server/data";

export function generateStaticParams() {
  return [{ slug: [] }, ...categories.map((c) => ({ slug: [c.slug] }))];
}

export async function generateMetadata({
  params,
}: PageProps<"/jewellery/[[...slug]]">): Promise<Metadata> {
  const { slug } = await params;
  const c = slug?.[0] ? categories.find((x) => x.slug === slug[0]) : undefined;
  return {
    title: c ? `${c.title}` : "All jewellery",
    description: c?.blurb ?? "Every Swarna design, priced live from today's rate.",
  };
}

export default function Page({ params }: PageProps<"/jewellery/[[...slug]]">) {
  return (
    <Suspense fallback={<Head title="Jewellery" blurb="" />}>
      <CategoryListing params={params} />
    </Suspense>
  );
}

function Head({ title, blurb }: { title: string; blurb: string }) {
  return (
    <header className="pt-10">
      <h1 className="font-display text-display-l">{title}</h1>
      {blurb ? <p className="mt-2 text-body-l text-muted">{blurb}</p> : null}
    </header>
  );
}

async function CategoryListing({
  params,
}: {
  params: PageProps<"/jewellery/[[...slug]]">["params"];
}) {
  const { slug } = await params;
  if (slug && slug.length > 1) notFound();
  const category = slug?.[0] ? categories.find((c) => c.slug === slug[0]) : undefined;
  if (slug?.[0] && !category) notFound();
  const scope = category ? { category: category.slug } : {};
  const initial = await serverCall("catalog.list", scope);
  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
      <Head
        title={category?.title ?? "All jewellery"}
        blurb={category?.blurb ?? "Every design, priced live from today's rate."}
      />
      <Suspense>
        <Listing scope={scope} initial={initial.ok ? initial.value : undefined} />
      </Suspense>
    </div>
  );
}
