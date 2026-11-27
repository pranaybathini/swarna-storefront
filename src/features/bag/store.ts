"use client";
/**
 * The bag (M2 will move it behind the RPC layer with held quotes). For now: line identities in
 * localStorage; prices are always re-quoted live, never stored (ADR-0003).
 */
import { useSyncExternalStore } from "react";

export interface BagLine {
  productId: string;
  variantId: string;
  qty: number;
  /** Display-only snapshot. Prices are never stored here. */
  name: string;
  slug: string;
  detail: string;
}

const KEY = "swarna.bag.v1";
const listeners = new Set<() => void>();
let lines: BagLine[] = [];
let loaded = false;
let open = false;

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed))
      lines = parsed.filter(
        (l): l is BagLine => typeof l?.productId === "string" && typeof l?.variantId === "string" && typeof l?.name === "string" && typeof l?.slug === "string" && Number.isInteger(l?.qty) && l.qty > 0 && l.qty <= 10,
      );
  } catch {
    lines = [];
  }
}

function emit() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    /* storage unavailable (private mode): the bag still works for this session */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const EMPTY: BagLine[] = [];

export const bag = {
  add(line: Omit<BagLine, "qty">, qty = 1) {
    load();
    const i = lines.findIndex((l) => l.variantId === line.variantId);
    lines = i >= 0 ? lines.map((l, j) => (j === i ? { ...l, qty: Math.min(10, l.qty + qty) } : l)) : [...lines, { ...line, qty }];
    open = true;
    emit();
  },
  setQty(variantId: string, qty: number) {
    lines = qty <= 0 ? lines.filter((l) => l.variantId !== variantId) : lines.map((l) => (l.variantId === variantId ? { ...l, qty: Math.min(10, qty) } : l));
    emit();
  },
  setOpen(v: boolean) {
    open = v;
    listeners.forEach((l) => l());
  },
};

export function useBag() {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => (load(), lines),
    () => EMPTY,
  );
  const isOpen = useSyncExternalStore(subscribe, () => open, () => false);
  return { lines: snapshot, count: snapshot.reduce((s, l) => s + l.qty, 0), isOpen };
}
