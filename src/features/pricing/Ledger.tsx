"use client";
/**
 * The reckoning: a price shown as its working (OJS-P1, P2, P5, P6). Used by the home scale and
 * the product page. Every row is real output of the pricing engine.
 */
import type { CSSProperties } from "react";
import type { Product, Variant } from "@/core/domain/catalog";
import { formatBp, formatGrams, formatINR, formatRate } from "@/core/domain/format";
import { PURITIES } from "@/core/domain/metal";
import type { Breakup } from "@/core/domain/pricing";
import type { Milligrams, Paise } from "@/core/domain/units";
import { cn } from "@/lib/cn";
import { Rolling } from "@/ui/Rolling";
import { describeMaking, describeStones } from "./describe";

interface Row {
  key: string;
  label: string;
  working?: string;
  amount: Paise;
  sign?: "−" | "";
}

export function ledgerRows(
  b: Breakup,
  product: Pick<Product, "making">,
  variant: Pick<Variant, "stones" | "purity">,
): Row[] {
  const qty = b.qty > 1 ? ` × ${b.qty}` : "";
  const rows: Row[] = [
    {
      key: "metal",
      label: `${PURITIES[variant.purity].label} metal`,
      working: `${formatGrams((b.netWeight / b.qty) as Milligrams)} × ${formatRate(b.rate)}${qty}`,
      amount: b.components.metal,
    },
    {
      key: "making",
      label: "Making charges",
      working: describeMaking(product.making),
      amount: b.components.making,
    },
  ];
  if (b.components.stones > 0)
    rows.push({
      key: "stones",
      label: "Stones",
      working: describeStones(variant.stones),
      amount: b.components.stones,
    });
  if (b.components.other > 0)
    rows.push({
      key: "other",
      label: "Hallmarking",
      working: "BIS hallmark & HUID",
      amount: b.components.other,
    });
  for (const d of b.discounts)
    rows.push({
      key: `d-${d.id}`,
      label: d.label,
      working: `off ${d.component}`,
      amount: d.amount,
      sign: "−",
    });
  const gstRates = [...new Set(b.taxes.map((t) => (t.kind === "IGST" ? t.rate : t.rate * 2)))];
  rows.push({
    key: "gst",
    label: `GST ${gstRates.map((r) => formatBp(r as never)).join(" + ")}`,
    working: b.interState
      ? "IGST, inter-state"
      : `CGST + SGST, ${formatINR(b.taxes.find((t) => t.kind === "CGST")?.amount ?? (0 as Paise), { paise: true })} each`,
    amount: b.taxTotal,
  });
  if (b.roundOff !== 0)
    rows.push({
      key: "round",
      label: "Round off",
      amount: Math.abs(b.roundOff) as Paise,
      sign: b.roundOff < 0 ? "−" : "",
    });
  return rows;
}

export function Ledger({
  breakup,
  product,
  variant,
  stagger = false,
  totalLabel = "Total",
  className,
  animKey,
  compact = false,
}: {
  breakup: Breakup;
  product: Pick<Product, "making">;
  variant: Pick<Variant, "stones" | "purity">;
  stagger?: boolean;
  totalLabel?: string;
  className?: string;
  animKey?: string;
  /** One line per row (label · working), for the home scale. */
  compact?: boolean;
}) {
  const rows = ledgerRows(breakup, product, variant);
  return (
    <div className={cn("w-full", className)}>
      <dl key={animKey} className="divide-y divide-hairline border-y border-hairline">
        {rows.map((r, i) => (
          <div
            key={r.key}
            className={cn(
              "grid grid-cols-[1fr_auto] items-baseline gap-x-6",
              compact ? "py-2" : "py-2.5",
              stagger && "ledger-row",
            )}
            style={stagger ? ({ "--i": i } as CSSProperties) : undefined}
          >
            <dt className={cn(compact && "min-w-0 truncate")}>
              <span>{r.label}</span>
              {r.working ? (
                <span className={cn("num text-sm text-muted", compact ? "ml-2" : "block")}>
                  {r.working}
                </span>
              ) : null}
            </dt>
            <dd className="num text-right">
              {r.sign === "−" ? "−" : r.key === "round" ? "+" : ""}
              {r.key === "round"
                ? formatINR(r.amount, { paise: true })
                : formatINR(r.amount, { paise: r.key === "gst" })}
            </dd>
          </div>
        ))}
      </dl>
      <div className={cn("flex items-baseline justify-between gap-6", compact ? "pt-3" : "pt-4")}>
        <span className="text-muted">
          {totalLabel}
          <span className="block text-sm">
            incl. GST{breakup.savings > 0 ? ` · you save ${formatINR(breakup.savings)}` : ""}
          </span>
        </span>
        <span
          className={cn(
            "num font-medium leading-none tracking-[-0.02em]",
            compact ? "text-[2.25rem]" : "text-[2.5rem]",
          )}
        >
          <Rolling value={breakup.total} format={(v) => formatINR(v as Paise)} />
        </span>
      </div>
    </div>
  );
}
