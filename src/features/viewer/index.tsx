"use client";
import dynamic from "next/dynamic";

/** Client-only, code-split: three.js never ships in the server bundle or blocks first paint. */
export const ProductViewer = dynamic(() => import("./ProductViewer").then((m) => m.ProductViewer), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-surface/60" aria-hidden />,
});

export const StoryCanvas = dynamic(() => import("./StoryCanvas").then((m) => m.StoryCanvas), {
  ssr: false,
  loading: () => null,
});
export type { StoryCursor, StoryStep } from "./Explode";

export const Inspector = dynamic(() => import("./Inspector").then((m) => m.Inspector), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-surface/60" aria-hidden />,
});
export { useTurn } from "./turn";
