import { quote, type Breakup } from "../domain/pricing";
import type { StateCode } from "../domain/gst";
import { err, ok, type Result } from "../domain/result";
import type { Ctx } from "../ports";
import { currentRates } from "./rates";
import { getSettings } from "./settings";

/** A price held for a limited time (ADR-0003). */
export interface Quote {
  id: string;
  productId: string;
  variantId: string;
  qty: number;
  breakup: Breakup;
  createdAt: string;
  expiresAt: string;
}

export async function quoteVariant(
  ctx: Ctx,
  input: { productId: string; variantId: string; qty: number; shipState?: StateCode | undefined },
): Promise<Result<Quote>> {
  const product = await ctx.repos.catalog.productById(input.productId);
  const variant = product?.variants.find((v) => v.id === input.variantId);
  if (!product || !variant)
    return err({ code: "NOT_FOUND", entity: "variant", id: input.variantId });
  const [{ current }, settings] = await Promise.all([currentRates(ctx), getSettings(ctx)]);
  const breakup = quote({
    product,
    variant,
    rates: current,
    gst: settings.gst,
    supply: {
      storeState: settings.state,
      ...(input.shipState ? { shipState: input.shipState } : {}),
    },
    qty: input.qty,
  });
  const now = ctx.clock.now();
  return ok({
    id: `q_${current.id}_${variant.id}_${input.qty}_${input.shipState ?? settings.state}`,
    productId: product.id,
    variantId: variant.id,
    qty: input.qty,
    breakup,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + settings.quoteTtlMinutes * 60_000).toISOString(),
  });
}
