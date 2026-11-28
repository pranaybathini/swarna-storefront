"use client";
import type { MutableRefObject } from "react";
import type { ModelRecipe } from "@/core/domain/catalog";
import type { GoldColour, Purity } from "@/core/domain/metal";
import { ExplodedJewel, type StoryCursor } from "./Explode";
import { Fit, Stage } from "./Stage";

export function StoryCanvas({
  recipe,
  purity,
  colour,
  cursor,
  label,
  className,
  onReady,
}: {
  recipe: ModelRecipe;
  purity: Purity;
  colour?: GoldColour | undefined;
  cursor: MutableRefObject<StoryCursor>;
  label: string;
  className?: string;
  onReady?: () => void;
}) {
  return (
    <Stage label={label} className={className ?? "size-full"} interactive={false} spin={0.22} shadow camera={[0, 0.5, 4.9]} {...(onReady ? { onReady } : {})}>
      <Fit deps={[recipe, purity, colour]} radius={0.82}>
        <ExplodedJewel key={`${recipe.kind}:${purity}:${colour}`} recipe={recipe} purity={purity} colour={colour} cursor={cursor} />
      </Fit>
    </Stage>
  );
}
