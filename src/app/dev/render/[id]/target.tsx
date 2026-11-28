"use client";
import { useState } from "react";
import type { ModelRecipe } from "@/core/domain/catalog";
import type { GoldColour, Purity } from "@/core/domain/metal";
import { ProductViewer } from "@/features/viewer";
import { VIEWS, type View } from "@/features/viewer/ProductViewer";

export function RenderTarget({
  view = "front",
  ...props
}: {
  recipe: ModelRecipe;
  purity: Purity;
  colour?: GoldColour | undefined;
  label: string;
  view?: View;
}) {
  const [ready, setReady] = useState(false);
  return (
    <div className="size-[1000px] bg-transparent" data-ready={ready ? "1" : "0"} id="render">
      <ProductViewer
        {...props}
        camera={[...VIEWS[view]]}
        className="size-full"
        interactive={false}
        spin={0}
        still
        onReady={() => setTimeout(() => setReady(true), 1200)}
      />
    </div>
  );
}
