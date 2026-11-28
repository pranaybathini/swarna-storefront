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
  onReady?: () => void;
}

export function ProductViewer({ recipe, purity, colour, label, className, interactive = true, spin, still, shadow, onReady }: ProductViewerProps) {
  return (
    <Stage
      label={label}
      className={className ?? "size-full"}
      interactive={interactive}
      {...(spin !== undefined ? { spin } : {})}
      {...(still !== undefined ? { still } : {})}
      {...(shadow !== undefined ? { shadow } : {})}
      {...(onReady ? { onReady } : {})}
    >
      <Fit deps={[recipe, purity, colour]}>
        <Jewel recipe={recipe} purity={purity} colour={colour} />
      </Fit>
    </Stage>
  );
}
