"use client";
/**
 * The bag: line identities in localStorage, plus the quote each line was added on. Prices are
 * always re-quoted, never stored (ADR-0003).
 */
import { useSyncExternalStore } from "react";

export interface BagLine {
  productId: string;
  variantId: string;
  qty: number;
  /** The quote the visitor saw when adding. It names a rate snapshot, not a price: checkout
   *  honours it while it is valid and re-prices at today's rate otherwise (ADR-0003). */
  quoteId?: string;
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
        (l): l is BagLine =>
          typeof l?.productId === "string" &&
          typeof l?.variantId === "string" &&
          typeof l?.name === "string" &&
          typeof l?.slug === "string" &&
          Number.isInteger(l?.qty) &&
          l.qty > 0 &&
          l.qty <= 10,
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
    lines =
      i >= 0
        ? lines.map((l, j) =>
            j === i
              ? {
                  ...l,
                  ...(line.quoteId ? { quoteId: line.quoteId } : {}),
                  qty: Math.min(10, l.qty + qty),
                }
              : l,
          )
        : [...lines, { ...line, qty }];
    open = true;
    emit();
  },
  setQty(variantId: string, qty: number) {
    lines =
      qty <= 0
        ? lines.filter((l) => l.variantId !== variantId)
        : lines.map((l) => (l.variantId === variantId ? { ...l, qty: Math.min(10, qty) } : l));
    emit();
  },
  /** Remember the quote a line is priced on, so the price stays held through checkout. */
  hold(variantId: string, quoteId: string) {
    load();
    if (!lines.some((l) => l.variantId === variantId && l.quoteId !== quoteId)) return;
    lines = lines.map((l) => (l.variantId === variantId ? { ...l, quoteId } : l));
    emit();
  },
  clear() {
    lines = [];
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
  const isOpen = useSyncExternalStore(
    subscribe,
    () => open,
    () => false,
  );
  return { lines: snapshot, count: snapshot.reduce((s, l) => s + l.qty, 0), isOpen };
}
