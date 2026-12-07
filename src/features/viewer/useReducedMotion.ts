"use client";
import { useSyncExternalStore } from "react";

/**
 * Kept apart from Stage.tsx on purpose: Stage imports three.js, so importing this hook from
 * there pulled the whole 3D library into every page that only needed to read a media query.
 */
const RM = "(prefers-reduced-motion: reduce)";
export function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(RM);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(RM).matches,
    () => false,
  );
}
