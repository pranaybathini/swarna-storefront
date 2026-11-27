import { notFound } from "next/navigation";
import { Suspense } from "react";
import { products } from "@seed/catalog";
import { primaryVariant } from "@/core/domain/catalog";
import { RenderTarget } from "./target";

/** Thumbnail render target used by scripts/render-thumbnails.ts. Not linked from the site. */
export function generateStaticParams() {
  return products.map((p) => ({ id: p.id }));
}

export default function Render({ params }: PageProps<"/dev/render/[id]">) {
  return (
    <Suspense>
      <Target params={params} />
    </Suspense>
  );
}

async function Target({ params }: { params: PageProps<"/dev/render/[id]">["params"] }) {
  const { id } = await params;
  const p = products.find((x) => x.id === id);
  if (!p) notFound();
  const v = primaryVariant(p);
  return <RenderTarget recipe={p.model} purity={v.purity} colour={v.colour} label={p.name} />;
}
