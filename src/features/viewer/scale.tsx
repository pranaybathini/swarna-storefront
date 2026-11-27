"use client";
import dynamic from "next/dynamic";

export const ScaleScene = dynamic(() => import("./ScaleScene").then((m) => m.ScaleScene), {
  ssr: false,
  loading: () => null,
});
