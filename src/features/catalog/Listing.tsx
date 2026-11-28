"use client";
/**
 * Category / collection / search listing. Filter state lives in the URL (shareable, back-button
 * safe); results come from the same `catalog.list` procedure in either data mode.
 */
import { keepPreviousData } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { useRpc } from "@/api/hooks";
import type { ProcOutput } from "@/core/api/procedures";
import { formatINR } from "@/core/domain/format";
import { PURITIES, type Purity } from "@/core/domain/metal";
import type { CatalogQueryInput } from "@/core/schemas";
import { rupees } from "@/core/domain/units";
import { stoneName } from "@/features/pricing/describe";
import { cn } from "@/lib/cn";
import { ProductCard } from "./ProductCard";

const PRICE_BANDS: { label: string; min?: number; max?: number }[] = [
  { label: "Under ₹25,000", max: 25_000 },
  { label: "₹25,000 – ₹50,000", min: 25_000, max: 50_000 },
  { label: "₹50,000 – ₹1 lakh", min: 50_000, max: 1_00_000 },
  { label: "₹1 – 2 lakh", min: 1_00_000, max: 2_00_000 },
  { label: "Above ₹2 lakh", min: 2_00_000 },
];
const SORTS = [
  ["popular", "Most loved"],
  ["price-asc", "Price, low to high"],
  ["price-desc", "Price, high to low"],
  ["newest", "Newest"],
  ["weight-desc", "Heaviest first"],
] as const;
const LIST_KEYS = ["metal", "purity", "stone", "gender", "occasion"] as const;
type ListKey = (typeof LIST_KEYS)[number];
const LABELS: Record<ListKey, string> = {
  metal: "Metal",
  purity: "Purity",
  stone: "Stone",
  gender: "For",
  occasion: "Occasion",
};
const pretty = (k: ListKey, v: string) =>
  k === "purity"
    ? (PURITIES[v as Purity]?.label ?? v)
    : k === "stone"
      ? stoneName(v as never)
      : v.charAt(0).toUpperCase() + v.slice(1);

function readQuery(sp: URLSearchParams, scope: ListingScope): CatalogQueryInput {
  const list = (k: string) => (sp.get(k) ? sp.get(k)!.split(",").filter(Boolean) : undefined);
  const num = (k: string) =>
    sp.get(k) && /^\d+$/.test(sp.get(k)!) ? Number(sp.get(k)) : undefined;
  const q: Record<string, unknown> = { ...scope };
  for (const k of LIST_KEYS) if (list(k)) q[k] = list(k);
  if (num("min") !== undefined) q.minPrice = num("min");
  if (num("max") !== undefined) q.maxPrice = num("max");
  if (sp.get("instock") === "1") q.inStock = true;
  if (sp.get("q")) q.q = sp.get("q")!;
  if (sp.get("sort")) q.sort = sp.get("sort");
  if (num("page")) q.page = num("page");
  return q as CatalogQueryInput;
}

export type ListingScope = {
  category?: string;
  collection?: string;
  audience?: ("women" | "men" | "unisex" | "kids")[];
};

export function Listing({
  scope,
  initial,
}: {
  scope: ListingScope;
  initial?: ProcOutput<"catalog.list"> | undefined;
}) {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const query = useMemo(() => readQuery(new URLSearchParams(sp.toString()), scope), [sp, scope]);
  const pristine = sp.toString() === "";
  const { data, isPending, isError } = useRpc("catalog.list", query, {
    placeholderData: keepPreviousData,
    ...(pristine && initial ? { initialData: initial } : {}),
  });
  const [sheet, setSheet] = useState(false);
  const sheetRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = sheetRef.current;
    if (!d) return;
    if (sheet && !d.open) d.showModal();
    if (!sheet && d.open) d.close();
  }, [sheet]);

  const set = (mut: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(sp.toString());
    mut(p);
    p.delete("page");
    const s = p.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };
  const toggle = (k: ListKey, v: string) =>
    set((p) => {
      const cur = new Set((p.get(k) ?? "").split(",").filter(Boolean));
      if (cur.has(v)) cur.delete(v);
      else cur.add(v);
      if (cur.size) p.set(k, [...cur].join(","));
      else p.delete(k);
    });
  const active = (k: ListKey, v: string) => ((p) => p.includes(v))((sp.get(k) ?? "").split(","));
  const band = PRICE_BANDS.find(
    (b) =>
      String(b.min ?? "") === (sp.get("min") ?? "") &&
      String(b.max ?? "") === (sp.get("max") ?? ""),
  );

  const chips: { label: string; clear: () => void }[] = [];
  for (const k of LIST_KEYS)
    for (const v of (sp.get(k) ?? "").split(",").filter(Boolean))
      chips.push({ label: pretty(k, v), clear: () => toggle(k, v) });
  if (sp.get("min") || sp.get("max"))
    chips.push({
      label: band?.label ?? "Price",
      clear: () => set((p) => (p.delete("min"), p.delete("max"))),
    });
  if (sp.get("instock"))
    chips.push({ label: "In stock", clear: () => set((p) => p.delete("instock")) });
  if (sp.get("q"))
    chips.push({ label: `“${sp.get("q")}”`, clear: () => set((p) => p.delete("q")) });

  const filters = data ? (
    <div className="space-y-8">
      {(["metal", "purity", "stone", "occasion", "gender"] as const).map((k) => {
        const facet = data.facets[k] as { value: string; count: number }[];
        if (k === "gender" && scope.audience) return null;
        if (facet.length < 2 && !sp.get(k)) return null;
        return (
          <fieldset key={k}>
            <legend className="micro text-muted">{LABELS[k]}</legend>
            <ul className="mt-3 space-y-1">
              {facet.map((f) => (
                <li key={f.value}>
                  <label className="flex min-h-9 items-center gap-3 text-[0.9375rem]">
                    <input
                      type="checkbox"
                      className="size-4"
                      checked={active(k, f.value)}
                      onChange={() => toggle(k, f.value)}
                    />
                    <span className="flex-1">{pretty(k, f.value)}</span>
                    <span className="num text-sm text-muted">{f.count}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        );
      })}
      <fieldset>
        <legend className="micro text-muted">Price, incl. GST</legend>
        <ul className="mt-3 space-y-1">
          {PRICE_BANDS.map((b) => (
            <li key={b.label}>
              <label className="flex min-h-9 items-center gap-3 text-[0.9375rem]">
                <input
                  type="radio"
                  name="price"
                  className="size-4"
                  checked={band === b}
                  onChange={() =>
                    set((p) => {
                      p.delete("min");
                      p.delete("max");
                      if (b.min) p.set("min", String(b.min));
                      if (b.max) p.set("max", String(b.max));
                    })
                  }
                />
                <span className="num">{b.label}</span>
              </label>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">Prices move with today&apos;s rate.</p>
      </fieldset>
      <label className="flex min-h-9 items-center gap-3 text-[0.9375rem]">
        <input
          type="checkbox"
          className="size-4"
          checked={sp.get("instock") === "1"}
          onChange={() =>
            set((p) => (p.get("instock") ? p.delete("instock") : p.set("instock", "1")))
          }
        />
        Ready to ship
      </label>
    </div>
  ) : null;

  const pages = data ? Math.ceil(data.total / data.pageSize) : 0;

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside aria-label="Filters" className="hidden lg:block">
        {filters}
      </aside>
      <div>
        <div className="flex flex-wrap items-center gap-3 border-b border-hairline pb-4">
          <button className="btn btn-secondary min-h-10 lg:hidden" onClick={() => setSheet(true)}>
            <SlidersHorizontal className="size-4" /> Filters
            {chips.length ? ` (${chips.length})` : ""}
          </button>
          <p className="num text-muted" aria-live="polite">
            {data ? `${data.total} ${data.total === 1 ? "design" : "designs"}` : " "}
            {data && data.total ? (
              <span className="hidden sm:inline">
                , from{" "}
                {formatINR(
                  Math.min(
                    ...(data.items.length ? data.items.map((i) => i.price) : [rupees(0)]),
                  ) as never,
                )}
              </span>
            ) : null}
          </p>
          <label className="ml-auto flex items-center gap-2 text-sm">
            <span className="text-muted">Sort</span>
            <select
              value={sp.get("sort") ?? "popular"}
              onChange={(e) =>
                set((p) =>
                  e.target.value === "popular" ? p.delete("sort") : p.set("sort", e.target.value),
                )
              }
              className="h-10 rounded-xs border border-hairline-strong bg-bg px-2"
            >
              {SORTS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>
        {chips.length ? (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Active filters">
            {chips.map((c) => (
              <li key={c.label}>
                <button
                  onClick={c.clear}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-hairline-strong px-3 text-sm hover:border-ink"
                  aria-label={`Remove filter ${c.label}`}
                >
                  {c.label} <X className="size-3.5" />
                </button>
              </li>
            ))}
            <li>
              <button
                onClick={() =>
                  router.replace(
                    sp.get("q") ? `${pathname}?q=${encodeURIComponent(sp.get("q")!)}` : pathname,
                    { scroll: false },
                  )
                }
                className="h-8 px-2 text-sm underline"
              >
                Clear all
              </button>
            </li>
          </ul>
        ) : null}

        {isError ? (
          <p className="py-16 text-muted">
            We couldn&apos;t load these pieces. Check your connection and try again.
          </p>
        ) : isPending && !data ? (
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <li key={i}>
                <div className="aspect-[4/5] animate-pulse bg-surface" />
                <div className="mt-3 h-4 w-2/3 animate-pulse bg-surface" />
              </li>
            ))}
          </ul>
        ) : data && data.items.length === 0 ? (
          <div className="py-16">
            <p className="text-body-l">No designs match these filters.</p>
            <p className="mt-2 text-muted">Try removing one, or widen the price band.</p>
          </div>
        ) : (
          <ul
            className={cn(
              "mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 xl:grid-cols-4 transition-opacity",
              isPending && "opacity-60",
            )}
          >
            {data?.items.map((c, i) => (
              <li key={c.id}>
                <ProductCard card={c} priority={i < 4} />
              </li>
            ))}
          </ul>
        )}

        {pages > 1 ? (
          <nav aria-label="Pages" className="mt-12 flex justify-center gap-2">
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                aria-current={n === (data?.page ?? 1) ? "page" : undefined}
                onClick={() => {
                  const p = new URLSearchParams(sp.toString());
                  p.set("page", String(n));
                  router.replace(`${pathname}?${p}`);
                }}
                className={cn(
                  "num size-10 rounded-xs border",
                  n === data?.page ? "border-ink bg-ink text-bg" : "border-hairline-strong",
                )}
              >
                {n}
              </button>
            ))}
          </nav>
        ) : null}
      </div>

      <dialog
        ref={sheetRef}
        onClose={() => setSheet(false)}
        aria-label="Filters"
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto bg-bg p-6 text-ink backdrop:bg-[rgb(26_22_18/0.35)] lg:hidden"
      >
        <div className="mb-6 flex items-center justify-between">
          <h2 className="font-display text-h3">Filters</h2>
          <button
            onClick={() => setSheet(false)}
            className="grid size-10 place-items-center"
            aria-label="Close filters"
          >
            <X className="size-5" />
          </button>
        </div>
        {filters}
        <button className="btn btn-primary mt-8 w-full" onClick={() => setSheet(false)}>
          Show {data?.total ?? ""} designs
        </button>
      </dialog>
    </div>
  );
}
