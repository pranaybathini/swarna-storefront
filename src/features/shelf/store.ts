"use client";
/**
 * Per-visitor shelves kept in this browser: the wishlist, recently viewed pieces and the
 * comparison tray. They hold product ids only; prices are always re-read live.
 */
import { useSyncExternalStore } from "react";

function shelf(key: string, max: number) {
  const listeners = new Set<() => void>();
  let ids: string[] = [];
  let loaded = false;
  const EMPTY: string[] = [];
  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const v: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
      ids = Array.isArray(v)
        ? v.filter((x): x is string => typeof x === "string").slice(0, max)
        : [];
    } catch {
      ids = [];
    }
  };
  const set = (next: string[]) => {
    ids = next.slice(0, max);
    try {
      window.localStorage.setItem(key, JSON.stringify(ids));
    } catch {
      /* private mode: the shelf still works for this visit */
    }
    listeners.forEach((l) => l());
  };
  const api = {
    has: (id: string) => (load(), ids.includes(id)),
    toggle: (id: string) => (
      load(),
      set(ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids])
    ),
    add: (id: string) => (load(), set([id, ...ids.filter((x) => x !== id)])),
    remove: (id: string) => (load(), set(ids.filter((x) => x !== id))),
    clear: () => set([]),
    subscribe: (l: () => void) => (listeners.add(l), () => listeners.delete(l)),
    snapshot: () => (load(), ids),
    server: () => EMPTY,
  };
  return api;
}

export const wishlist = shelf("swarna.wishlist.v1", 60);
export const recent = shelf("swarna.recent.v1", 12);
/** Up to three pieces side by side. */
export const compare = shelf("swarna.compare.v1", 3);

export const useShelf = (s: typeof wishlist) =>
  useSyncExternalStore(s.subscribe, s.snapshot, s.server);
