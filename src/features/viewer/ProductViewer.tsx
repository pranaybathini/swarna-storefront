"use client";
import type { ModelRecipe } from "@/core/domain/catalog";
import type { GoldColour, Purity } from "@/core/domain/metal";
import { Jewel } from "./Jewel";
import { Fit, Stage } from "./Stage";

export interface ProductViewerProps {
  recipe: ModelRecipe;
  purity: Purity;
  colour?: GoldColour | undefined;
  label: string;
  className?: string;
  interactive?: boolean;
  spin?: number;
  still?: boolean;
  shadow?: boolean;
  camera?: [number, number, number];
  onReady?: () => void;
}

/** Named camera positions: the "angles" of a product gallery, rendered from the real model. */
export const VIEWS = {
  front: [0, 0.35, 4.2],
  side: [3.3, 0.9, 2.5],
  top: [0.15, 3.9, 1.6],
  macro: [1.1, 0.55, 2.55],
} as const satisfies Record<string, [number, number, number]>;
export type View = keyof typeof VIEWS;

export function ProductViewer({
  recipe,
  purity,
  colour,
  label,
  className,
  interactive = true,
  spin,
  still,
  shadow,
  camera,
  onReady,
}: ProductViewerProps) {
  return (
    <Stage
      label={label}
      className={className ?? "size-full"}
      interactive={interactive}
      {...(spin !== undefined ? { spin } : {})}
      {...(still !== undefined ? { still } : {})}
      {...(shadow !== undefined ? { shadow } : {})}
      {...(camera ? { camera } : {})}
      {...(onReady ? { onReady } : {})}
    >
      <Fit deps={[recipe, purity, colour]}>
        <Jewel recipe={recipe} purity={purity} colour={colour} />
      </Fit>
    </Stage>
  );
}
