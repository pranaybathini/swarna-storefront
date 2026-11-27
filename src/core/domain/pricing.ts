/**
 * The pricing engine (PRD C1–C6). Pure and deterministic: same inputs, same breakup, on the
 * server and in the browser. Every intermediate value is integer paise (ADR-0002).
 *
 * Order of operations:
 *   1. components  = metal, making, stones, other   (× qty)
 *   2. discounts   reduce a named component (OJS-P5), clamped so a component never goes negative
 *   3. taxable     = components − discounts            (discounts on the invoice reduce value)
 *   4. tax         per rate group; CGST+SGST (intra-state) or IGST (inter-state), each line
 *                  rounded half-up to the paisa on its own
 *   5. total       rounded to the rupee with an explicit round-off line
 */
import type { MakingRule, Product, Variant } from "./catalog";
import type { GstSettings, StateCode, TaxKind } from "./gst";
import type { Purity } from "./metal";
import type { RateSnapshot } from "./rates";
import {
  type BasisPoints,
  type Milligrams,
  type Paise,
  type PaisePerGram,
  ZERO,
  add,
  applyBp,
  bp,
  metalValue,
  min,
  mulDivHalfUp,
  paise,
  roundToRupee,
  sub,
} from "./units";

export type Component = "metal" | "making" | "stones" | "other";
export const COMPONENTS: readonly Component[] = ["metal", "making", "stones", "other"];
export type Amounts = Record<Component, Paise>;

/** A discount produced by the offer engine (or a scheme bonus) against one component. */
export interface Adjustment {
  id: string;
  label: string;
  component: Component;
  amount: Paise;
}

export interface TaxLine {
  kind: TaxKind;
  rate: BasisPoints;
  base: Paise;
  amount: Paise;
}

export interface SupplyContext {
  storeState: StateCode;
  /** Unknown before checkout: assumed intra-state (the total is identical to within paise). */
  shipState?: StateCode;
}

export interface Breakup {
  purity: Purity;
  rate: PaisePerGram;
  rateAt: string;
  rateSnapshotId: string;
  netWeight: Milligrams;
  qty: number;
  components: Amounts;
  discounts: Adjustment[];
  taxable: Amounts;
  taxableTotal: Paise;
  taxes: TaxLine[];
  taxTotal: Paise;
  preRound: Paise;
  roundOff: Paise;
  total: Paise;
  savings: Paise;
  interState: boolean;
}

export interface QuoteInput {
  product: Pick<Product, "making" | "otherCharges">;
  variant: Pick<Variant, "purity" | "netWeight" | "stones">;
  rates: RateSnapshot;
  gst: GstSettings;
  supply: SupplyContext;
  adjustments?: readonly Adjustment[];
  qty?: number;
}

export function makingCharge(rule: MakingRule, metal: Paise, weight: Milligrams): Paise {
  switch (rule.kind) {
    case "percent":
      return applyBp(metal, rule.rate);
    case "perGram":
      return paise(mulDivHalfUp(weight, rule.rate, 1000));
    case "flat":
      return rule.amount;
    case "tiered": {
      const tier = rule.tiers.find((t) => t.uptoMg === null || weight <= t.uptoMg);
      if (!tier) throw new RangeError("tiered making rule must end with an open tier");
      return applyBp(metal, tier.rate);
    }
  }
}

const zeroAmounts = (): Amounts => ({ metal: ZERO, making: ZERO, stones: ZERO, other: ZERO });
const sumAmounts = (a: Amounts): Paise => add(...COMPONENTS.map((c) => a[c]));

export function quote(input: QuoteInput): Breakup {
  const qty = input.qty ?? 1;
  if (!Number.isInteger(qty) || qty < 1) throw new RangeError("qty must be a positive integer");
  const { variant, product, rates, gst, supply } = input;

  const rate = rates.board[variant.purity];
  const netWeight = (variant.netWeight * qty) as Milligrams;
  const metal = metalValue(netWeight, rate);
  const unitMetal = metalValue(variant.netWeight, rate);

  const components: Amounts = {
    metal,
    // Making is priced per piece then multiplied, so qty never changes the per-piece rounding.
    making: paise(makingCharge(product.making, unitMetal, variant.netWeight) * qty),
    stones: paise(variant.stones.reduce((s, x) => s + x.value, 0) * qty),
    other: paise(product.otherCharges * qty),
  };

  // 2. discounts, clamped per component in the order given
  const remaining = { ...components };
  const discounts: Adjustment[] = [];
  for (const adj of input.adjustments ?? []) {
    const amount = min(adj.amount, remaining[adj.component]);
    if (amount <= 0) continue;
    remaining[adj.component] = sub(remaining[adj.component], amount);
    discounts.push({ ...adj, amount });
  }
  const taxable = remaining;
  const taxableTotal = sumAmounts(taxable);

  // 4. tax by rate group
  const groups = new Map<number, Paise>();
  for (const c of COMPONENTS) {
    const r = gst.policy === "itemised" && c === "making" ? gst.makingRate : gst.goodsRate;
    groups.set(r, add(groups.get(r) ?? ZERO, taxable[c]));
  }
  const interState = supply.shipState !== undefined && supply.shipState !== supply.storeState;
  const taxes: TaxLine[] = [];
  for (const [r, base] of [...groups.entries()].sort((a, b) => a[0] - b[0])) {
    if (base <= 0) continue;
    if (interState) {
      taxes.push({ kind: "IGST", rate: bp(r), base, amount: applyBp(base, bp(r)) });
    } else {
      const half = bp(r / 2);
      if (!Number.isInteger(r / 2)) throw new RangeError(`GST rate ${r}bp cannot be split evenly`);
      taxes.push({ kind: "CGST", rate: half, base, amount: applyBp(base, half) });
      taxes.push({ kind: "SGST", rate: half, base, amount: applyBp(base, half) });
    }
  }
  const taxTotal = add(...taxes.map((t) => t.amount));
  const preRound = add(taxableTotal, taxTotal);
  const { total, roundOff } = roundToRupee(preRound);

  return {
    purity: variant.purity,
    rate,
    rateAt: rates.at,
    rateSnapshotId: rates.id,
    netWeight,
    qty,
    components,
    discounts,
    taxable,
    taxableTotal,
    taxes,
    taxTotal,
    preRound,
    roundOff,
    total,
    savings: add(...discounts.map((d) => d.amount)),
    interState,
  };
}

/** Sum several line breakups into a cart/order summary. */
export function summarise(lines: readonly Breakup[]) {
  const components = zeroAmounts();
  const taxable = zeroAmounts();
  for (const l of lines)
    for (const c of COMPONENTS) {
      components[c] = add(components[c], l.components[c]);
      taxable[c] = add(taxable[c], l.taxable[c]);
    }
  const taxTotal = add(...lines.map((l) => l.taxTotal));
  const preRound = add(...lines.map((l) => l.preRound));
  const { total, roundOff } = roundToRupee(preRound);
  return {
    components,
    taxable,
    taxableTotal: sumAmounts(taxable),
    taxTotal,
    savings: add(...lines.map((l) => l.savings)),
    preRound,
    roundOff,
    total,
  };
}
