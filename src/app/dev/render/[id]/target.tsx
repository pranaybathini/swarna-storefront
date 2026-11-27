"use client";
import { useState } from "react";
import type { ModelRecipe } from "@/core/domain/catalog";
import type { GoldColour, Purity } from "@/core/domain/metal";
import { ProductViewer } from "@/features/viewer";

export function RenderTarget(props: { recipe: ModelRecipe; purity: Purity; colour?: GoldColour | undefined; label: string }) {
  const [ready, setReady] = useState(false);
  return (
    <div className="size-[1000px] bg-transparent" data-ready={ready ? "1" : "0"} id="render">
      <ProductViewer {...props} className="size-full" interactive={false} spin={0} still onReady={() => setTimeout(() => setReady(true), 1200)} />
    </div>
  );
}
