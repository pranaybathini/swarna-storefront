"use client";
import { useEffect, useRef, useState } from "react";

/**
 * A number that settles to its new value like a scale needle: dense, no overshoot (§8 "weight,
 * not bounce"). Reduced motion shows the final value immediately.
 */
export function useSettled(value: number, ms = 520): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = from.current;
    if (reduce || start === value) {
      from.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - Math.pow(1 - k, 4);
      const v = start + (value - start) * e;
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

export function Rolling({
  value,
  format,
  ms,
}: {
  value: number;
  format: (v: number) => string;
  ms?: number;
}) {
  const v = useSettled(value, ms);
  return (
    <>
      <span aria-hidden className="num">
        {format(Math.round(v))}
      </span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
