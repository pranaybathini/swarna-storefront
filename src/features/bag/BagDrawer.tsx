"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Minus, Plus, X } from "lucide-react";
import { useRpc } from "@/api/hooks";
import { formatINR } from "@/core/domain/format";
import type { Paise } from "@/core/domain/units";
import { bag, useBag, type BagLine } from "./store";

function Line({
  line,
  onTotal,
}: {
  line: BagLine;
  onTotal: (id: string, v: number | null) => void;
}) {
  const { data, isError } = useRpc(
    "pricing.quote",
    { productId: line.productId, variantId: line.variantId, qty: line.qty },
    { refetchInterval: 60_000 },
  );
  const total = data?.breakup.total ?? null;
  useEffect(() => onTotal(line.variantId, total), [line.variantId, total, onTotal]);
  return (
    <li className="flex gap-4 border-b border-hairline py-5">
      <div className="min-w-0 flex-1">
        <Link
          href={`/p/${line.slug}`}
          className="font-medium hover:underline"
          onClick={() => bag.setOpen(false)}
        >
          {line.name}
        </Link>
        <p className="text-sm text-muted">{line.detail}</p>
        <div
          className="mt-3 flex items-center gap-1"
          role="group"
          aria-label={`Quantity of ${line.name}`}
        >
          <button
            className="grid size-8 place-items-center rounded-xs border border-hairline hover:border-ink"
            onClick={() => bag.setQty(line.variantId, line.qty - 1)}
            aria-label={line.qty === 1 ? "Remove" : "Decrease quantity"}
          >
            <Minus className="size-3.5" />
          </button>
          <span className="num w-8 text-center" aria-live="polite">
            {line.qty}
          </span>
          <button
            className="grid size-8 place-items-center rounded-xs border border-hairline hover:border-ink disabled:opacity-40"
            disabled={line.qty >= 10}
            onClick={() => bag.setQty(line.variantId, line.qty + 1)}
            aria-label="Increase quantity"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
      </div>
      <div className="num text-right">
        {isError ? (
          <span className="text-sm text-kumkum">No longer available</span>
        ) : data ? (
          formatINR(data.breakup.total)
        ) : (
          <span className="inline-block h-4 w-16 animate-pulse bg-surface" />
        )}
        <p className="text-xs text-muted">incl. GST</p>
      </div>
    </li>
  );
}

export function BagDrawer() {
  const { lines, isOpen } = useBag();
  const ref = useRef<HTMLDialogElement>(null);
  const totals = useRef(new Map<string, number | null>());
  const totalRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (isOpen && !d.open) d.showModal();
    if (!isOpen && d.open) d.close();
  }, [isOpen]);

  const onTotal = (id: string, v: number | null) => {
    totals.current.set(id, v);
    for (const k of [...totals.current.keys()])
      if (!lines.some((l) => l.variantId === k)) totals.current.delete(k);
    const all = lines.map((l) => totals.current.get(l.variantId));
    if (totalRef.current)
      totalRef.current.textContent = all.every((x) => typeof x === "number")
        ? formatINR(all.reduce<number>((s, x) => s + (x ?? 0), 0) as Paise)
        : "—";
  };

  return (
    <dialog
      ref={ref}
      onClose={() => bag.setOpen(false)}
      onClick={(e) => e.target === ref.current && bag.setOpen(false)}
      aria-labelledby="bag-title"
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-md bg-bg text-ink shadow-soft backdrop:bg-[rgb(26_22_18/0.35)] open:flex open:flex-col"
    >
      <header className="flex items-center justify-between border-b border-hairline px-6 py-5">
        <h2 id="bag-title" className="font-display text-h3">
          Your bag
        </h2>
        <button
          onClick={() => bag.setOpen(false)}
          className="grid size-10 place-items-center rounded-xs hover:bg-surface"
          aria-label="Close bag"
        >
          <X className="size-5" />
        </button>
      </header>
      {lines.length === 0 ? (
        <div className="flex flex-1 flex-col items-start gap-4 px-6 py-10">
          <p className="text-body-l">Your bag is empty.</p>
          <p className="text-muted">Some of our favourite pieces start under ₹15,000.</p>
          <Link
            href="/jewellery?sort=price-asc"
            className="btn btn-secondary"
            onClick={() => bag.setOpen(false)}
          >
            See pieces by price
          </Link>
        </div>
      ) : (
        <>
          <ul className="flex-1 overflow-y-auto px-6">
            {lines.map((l) => (
              <Line key={l.variantId} line={l} onTotal={onTotal} />
            ))}
          </ul>
          <footer className="border-t border-hairline px-6 py-5">
            <div className="flex items-baseline justify-between">
              <span>Total, incl. GST</span>
              <span ref={totalRef} className="num text-h3">
                —
              </span>
            </div>
            <p className="mt-1 text-sm text-muted">
              Prices follow today&apos;s rate. The price you saw is held for 15 minutes.
            </p>
            <Link
              href="/checkout"
              className="btn btn-primary mt-4 w-full"
              onClick={() => bag.setOpen(false)}
            >
              Check out
            </Link>
            <p className="mt-2 text-xs text-muted">
              Pay by UPI, card, net banking, or a matured Swarna scheme.
            </p>
          </footer>
        </>
      )}
    </dialog>
  );
}
