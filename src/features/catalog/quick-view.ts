"use client";
/** Which product the quick-view sheet is showing (one per page, like the bag). */
import { useSyncExternalStore } from "react";

let slug: string | null = null;
const ls = new Set<() => void>();
export const quickView = {
  open(s: string) {
    slug = s;
    ls.forEach((l) => l());
  },
  close() {
    slug = null;
    ls.forEach((l) => l());
  },
};
export const useQuickView = () =>
  useSyncExternalStore(
    (l) => (ls.add(l), () => ls.delete(l)),
    () => slug,
    () => null,
  );
