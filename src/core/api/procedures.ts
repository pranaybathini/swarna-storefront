/**
 * The application's RPC surface: one typed map of procedures, transport-agnostic.
 *
 *   browser mode:  LocalTransport  → invoke(ctx=IndexedDB adapters, name, input)
 *   mysql mode:    HttpTransport   → POST /api/rpc/<name> → invoke(ctx=MySQL adapters, …)
 *
 * Inputs are validated here, at the edge, in both modes.
 */
import type { z } from "zod";
import { DomainException, err, ok, type DomainError, type Result } from "../domain/result";
import type { Ctx } from "../ports";
import {
  CatalogQuerySchema,
  EmptySchema,
  QuoteRequestSchema,
  RateHistorySchema,
  SlugSchema,
} from "../schemas";
import { getProduct, listProducts, taxonomy } from "../use-cases/catalog";
import { quoteVariant } from "../use-cases/pricing";
import { currentRates, rateHistory } from "../use-cases/rates";
import { getSettings } from "../use-cases/settings";
import type { Purity } from "../domain/metal";
import type { StateCode } from "../domain/gst";

type Handler<S extends z.ZodType, R> = (ctx: Ctx, input: z.output<S>) => Promise<R>;
interface Procedure<S extends z.ZodType, R> {
  input: S;
  handler: Handler<S, R>;
}
const proc = <S extends z.ZodType, R>(input: S, handler: Handler<S, R>): Procedure<S, R> => ({ input, handler });

export const procedures = {
  "rates.current": proc(EmptySchema, (ctx) => currentRates(ctx)),
  "rates.history": proc(RateHistorySchema, (ctx, i) => rateHistory(ctx, { purity: i.purity as Purity, range: i.range })),
  "catalog.taxonomy": proc(EmptySchema, (ctx) => taxonomy(ctx)),
  "catalog.list": proc(CatalogQuerySchema, (ctx, i) => listProducts(ctx, i)),
  "catalog.product": proc(SlugSchema, (ctx, i) => getProduct(ctx, i.slug)),
  "pricing.quote": proc(QuoteRequestSchema, (ctx, i) =>
    quoteVariant(ctx, { ...i, shipState: i.shipState as StateCode | undefined }),
  ),
  "settings.get": proc(EmptySchema, (ctx) => getSettings(ctx)),
} as const;

export type Procedures = typeof procedures;
export type ProcName = keyof Procedures;
export type ProcInput<N extends ProcName> = z.input<Procedures[N]["input"]>;
type Raw<N extends ProcName> = Awaited<ReturnType<Procedures[N]["handler"]>>;
/** Handlers may return a bare value or a Result; callers always see the success type. */
export type ProcOutput<N extends ProcName> = Raw<N> extends Result<infer T, DomainError> ? T : Raw<N>;

const isResult = (x: unknown): x is Result<unknown> =>
  typeof x === "object" && x !== null && "ok" in x && typeof (x as { ok: unknown }).ok === "boolean";

export const isProcName = (s: string): s is ProcName => Object.hasOwn(procedures, s);

/** Validate, run, and normalise to a JSON-safe Result. Never throws for domain errors. */
export async function invoke<N extends ProcName>(ctx: Ctx, name: N, rawInput: unknown): Promise<Result<ProcOutput<N>>> {
  const p = procedures[name] as unknown as Procedure<z.ZodType, unknown>;
  const parsed = p.input.safeParse(rawInput ?? {});
  if (!parsed.success) {
    return err({ code: "VALIDATION", issues: parsed.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`) });
  }
  try {
    const out = await p.handler(ctx, parsed.data);
    return (isResult(out) ? out : ok(out)) as Result<ProcOutput<N>>;
  } catch (e) {
    if (e instanceof DomainException) return err(e.error);
    throw e;
  }
}
