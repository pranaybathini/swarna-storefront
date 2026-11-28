"use client";
/**
 * Site search: a full-width sheet that drops from the top. Results arrive as you type (the same
 * catalogue search the listing uses), with renders and live prices. Keyboard: / or ⌘K opens it,
 * arrows move through results, Enter opens one (or the full results page), Esc closes.
 */
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Search, X } from "lucide-react";
import { useRpc } from "@/api/hooks";
import { formatINR } from "@/core/domain/format";
import { PURITIES } from "@/core/domain/metal";
import { cn } from "@/lib/cn";

const TRY: [string, string][] = [
  ["Solitaire", "/jewellery?q=solitaire"],
  ["Jhumkas", "/jewellery?q=jhumka"],
  ["22K gold", "/jewellery?purity=22K"],
  ["Polki", "/jewellery?q=polki"],
  ["Mangalsutra", "/jewellery/mangalsutra"],
  ["Platinum", "/jewellery?metal=platinum"],
  ["Under ₹50,000", "/jewellery?max=50000"],
  ["Gold coins", "/jewellery/coins"],
];

const SHOP: [string, string, string][] = [
  ["Women", "/women", "Solitaires, jhumkas, chokers"],
  ["Men", "/men", "Signets, chains, kadas"],
  ["Collections", "/collections", "Aangan, Rekha, Utsav, Taara"],
  ["Bridal", "/jewellery?occasion=wedding", "Kundan, polki, rani haar"],
  ["Today's rates", "/rates", "Gold, silver, platinum"],
];

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(-1);
  const term = useDeferredValue(q.trim());
  const searching = term.length >= 2;
  const { data, isPending } = useRpc(
    "catalog.list",
    { q: term, pageSize: 6 },
    { enabled: open && searching, staleTime: 30_000 },
  );
  const items = searching ? (data?.items ?? []) : [];

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      requestAnimationFrame(() => input.current?.focus());
    }
    if (!open && d.open) d.close();
  }, [open]);

  const go = (href: string) => {
    router.push(href);
    onClose();
    setQ("");
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label="Search Swarna"
      className="search-sheet fixed inset-x-0 top-0 m-0 max-h-[100dvh] w-full max-w-none overflow-y-auto bg-transparent p-0 text-ink backdrop:bg-[rgb(10_8_6/0.55)] backdrop:backdrop-blur-[6px]"
    >
      <div className="border-b border-hairline bg-bg shadow-soft">
        <div className="mx-auto max-w-[1100px] px-4 pt-6 pb-8 sm:px-6 sm:pt-10 sm:pb-12">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const hit = items[cursor];
              if (hit) return go(`/p/${hit.slug}`);
              if (q.trim()) go(`/jewellery?q=${encodeURIComponent(q.trim())}`);
            }}
            className="group relative flex items-center gap-4 border-b border-hairline-strong pb-3 transition-colors focus-within:border-accent"
          >
            <Search
              className="size-6 shrink-0 text-muted transition-colors group-focus-within:text-accent"
              strokeWidth={1.25}
              aria-hidden
            />
            <label htmlFor="sheet-search" className="sr-only">
              Search jewellery
            </label>
            <input
              ref={input}
              id="sheet-search"
              value={q}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => {
                setQ(e.target.value);
                setCursor(-1);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setCursor((c) => Math.min(items.length - 1, c + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setCursor((c) => Math.max(-1, c - 1));
                }
              }}
              placeholder="Search rings, 22K, polki…"
              aria-controls="sheet-results"
              aria-activedescendant={cursor >= 0 ? `hit-${cursor}` : undefined}
              className="min-w-0 flex-1 bg-transparent font-display text-[clamp(1.6rem,1rem+2.6vw,2.75rem)] leading-tight tracking-[-0.01em] placeholder:text-muted/50 focus:outline-none"
            />
            {q ? (
              <button
                type="button"
                onClick={() => (setQ(""), input.current?.focus())}
                className="text-sm text-muted hover:text-ink"
              >
                Clear
              </button>
            ) : null}
            <kbd className="hidden rounded-xs border border-hairline px-1.5 py-0.5 font-mono text-[0.6875rem] text-muted sm:inline">
              Esc
            </kbd>
            <button
              type="button"
              onClick={onClose}
              className="grid size-10 place-items-center rounded-full hover:bg-surface"
              aria-label="Close search"
            >
              <X className="size-5" strokeWidth={1.5} />
            </button>
          </form>

          {searching ? (
            <div id="sheet-results" className="mt-8">
              <div className="flex items-baseline justify-between gap-4">
                <p className="text-[0.75rem] tracking-[0.18em] text-muted uppercase">
                  {isPending && !data
                    ? "Searching…"
                    : data?.total
                      ? `${data.total} ${data.total === 1 ? "piece" : "pieces"}`
                      : "No pieces"}
                </p>
                {data?.total ? (
                  <button
                    onClick={() => go(`/jewellery?q=${encodeURIComponent(term)}`)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium hover:text-accent-text"
                  >
                    See all results <ArrowRight className="size-4" />
                  </button>
                ) : null}
              </div>
              {items.length ? (
                <ul
                  role="listbox"
                  aria-label="Results"
                  className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3"
                >
                  {items.map((it, i) => (
                    <li key={it.id} id={`hit-${i}`} role="option" aria-selected={i === cursor}>
                      <Link
                        href={`/p/${it.slug}`}
                        onClick={onClose}
                        onMouseEnter={() => setCursor(i)}
                        className={cn(
                          "search-hit group flex items-center gap-3 rounded-xs border p-2 transition-colors",
                          i === cursor
                            ? "border-accent bg-surface"
                            : "border-hairline hover:border-hairline-strong",
                        )}
                        style={{ animationDelay: `${i * 40}ms` }}
                      >
                        <span className="relative size-16 shrink-0 overflow-hidden rounded-xs bg-surface sm:size-20">
                          <Image
                            src={`/renders/${it.id}.webp`}
                            alt=""
                            fill
                            sizes="80px"
                            className="object-contain p-1.5 transition-transform duration-300 group-hover:scale-105"
                          />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{it.name}</span>
                          <span className="block truncate text-xs text-muted">
                            {PURITIES[it.purity].label}
                          </span>
                          <span className="num mt-1 block text-sm">{formatINR(it.price)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : !isPending ? (
                <p className="mt-6 text-body-l text-muted">
                  Nothing matches &ldquo;{term}&rdquo;. Try a stone (ruby, polki), a purity (22K) or
                  a piece (kada, hoops).
                </p>
              ) : null}
            </div>
          ) : (
            <div className="mt-8 grid gap-10 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <div>
                <p className="text-[0.75rem] tracking-[0.18em] text-muted uppercase">Try</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {TRY.map(([label, href]) => (
                    <li key={label}>
                      <button
                        onClick={() => go(href)}
                        className="inline-flex h-10 items-center rounded-full border border-hairline-strong px-4 text-sm transition-colors hover:border-accent hover:text-accent-text"
                      >
                        {label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-[0.75rem] tracking-[0.18em] text-muted uppercase">Shop</p>
                <ul className="mt-2 divide-y divide-hairline">
                  {SHOP.map(([label, href, note]) => (
                    <li key={label}>
                      <button
                        onClick={() => go(href)}
                        className="group flex w-full items-center justify-between gap-4 py-3 text-left"
                      >
                        <span>
                          <span className="font-display text-xl">{label}</span>
                          <span className="ml-3 text-sm text-muted">{note}</span>
                        </span>
                        <ArrowUpRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
