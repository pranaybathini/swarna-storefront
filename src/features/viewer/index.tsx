"use client";
import dynamic from "next/dynamic";

/** Client-only, code-split: three.js never ships in the server bundle or blocks first paint. */
export const ProductViewer = dynamic(() => import("./ProductViewer").then((m) => m.ProductViewer), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-surface/60" aria-hidden />,
});
