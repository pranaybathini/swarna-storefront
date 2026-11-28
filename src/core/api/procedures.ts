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
  AddressSchema,
  AdjustStockSchema,
  ProductInputSchema,
  RateImpactSchema,
  ReportsSchema,
  ResolveReturnSchema,
  ReturnSchema,
  CalcSchema,
  CatalogQuerySchema,
  CheckoutPreviewSchema,
  EmptySchema,
  EnrolSchema,
  IdSchema,
  InstalmentSchema,
  KycSchema,
  OrderStatusSchema,
  PayOrderSchema,
  PersonaSchema,
  PlaceOrderSchema,
  PlanSchema,
  ProfileSchema,
  PublishBoardSchema,
  QuoteRequestSchema,
  RateHistorySchema,
  RequestOtpSchema,
  RevealSchema,
  SettingsInputSchema,
  SlugSchema,
  TimeTravelSchema,
  VerifyOtpSchema,
} from "../schemas";
import type { Address, Kyc } from "../domain/identity";
import type { SchemePlan } from "../domain/scheme";
import { demoSignIn, me, requestOtp, signOut, verifyOtp } from "../use-cases/auth";
import {
  deleteMyAccount,
  exportMyData,
  saveAddress,
  saveKyc,
  updateProfile,
} from "../use-cases/account";
import {
  advanceOrder,
  getOrder,
  listOrders,
  myOrders,
  payOrder,
  placeOrder,
  priceCart,
  refreshPayment,
  requestReturn,
  resolveReturn,
} from "../use-cases/checkout";
import {
  calculate,
  closeEarly,
  enrol,
  listPlans,
  myScheme,
  mySchemes,
  payInstalment,
  savePlan,
  schemesOverview,
} from "../use-cases/schemes";
import {
  auditLog,
  listCustomers,
  publishBoard,
  revealPii,
  saveSettings,
  timeTravel,
} from "../use-cases/admin";
import {
  adjustStock,
  adminProduct,
  adminProducts,
  cancelBoard,
  customerProfile,
  dashboard,
  inventory,
  myPayments,
  payments,
  rateBoards,
  rateImpact,
  reports,
  saveProduct,
  type ProductInput,
} from "../use-cases/ops";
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
const proc = <S extends z.ZodType, R>(input: S, handler: Handler<S, R>): Procedure<S, R> => ({
  input,
  handler,
});

export const procedures = {
  "rates.current": proc(EmptySchema, (ctx) => currentRates(ctx)),
  "rates.history": proc(RateHistorySchema, (ctx, i) =>
    rateHistory(ctx, { purity: i.purity as Purity, range: i.range }),
  ),
  "catalog.taxonomy": proc(EmptySchema, (ctx) => taxonomy(ctx)),
  "catalog.list": proc(CatalogQuerySchema, (ctx, i) => listProducts(ctx, i)),
  "catalog.product": proc(SlugSchema, (ctx, i) => getProduct(ctx, i.slug)),
  "pricing.quote": proc(QuoteRequestSchema, (ctx, i) =>
    quoteVariant(ctx, { ...i, shipState: i.shipState as StateCode | undefined }),
  ),
  "settings.get": proc(EmptySchema, (ctx) => getSettings(ctx)),

  "auth.requestOtp": proc(RequestOtpSchema, (ctx, i) => requestOtp(ctx, i)),
  "auth.verifyOtp": proc(VerifyOtpSchema, (ctx, i) => verifyOtp(ctx, i)),
  "auth.demo": proc(PersonaSchema, (ctx, i) => demoSignIn(ctx, i)),
  "auth.signOut": proc(EmptySchema, (ctx) => signOut(ctx)),
  "auth.me": proc(EmptySchema, (ctx) => me(ctx)),

  "account.profile": proc(ProfileSchema, (ctx, i) => updateProfile(ctx, i)),
  "account.kyc": proc(KycSchema, (ctx, i) => saveKyc(ctx, i as Omit<Kyc, "submittedAt">)),
  "account.address": proc(AddressSchema, (ctx, i) => saveAddress(ctx, i as Address)),
  "account.export": proc(EmptySchema, (ctx) => exportMyData(ctx)),
  "account.delete": proc(EmptySchema, (ctx) => deleteMyAccount(ctx)),

  "checkout.preview": proc(CheckoutPreviewSchema, (ctx, i) =>
    priceCart(ctx, { ...i, shipState: i.shipState as StateCode | undefined }),
  ),
  "checkout.place": proc(PlaceOrderSchema, (ctx, i) =>
    placeOrder(ctx, { ...i, shipState: i.shipState as StateCode, shipTo: i.shipTo as Address }),
  ),
  "checkout.pay": proc(PayOrderSchema, (ctx, i) => payOrder(ctx, i)),
  "checkout.refresh": proc(IdSchema, (ctx, i) => refreshPayment(ctx, i)),
  "orders.mine": proc(EmptySchema, (ctx) => myOrders(ctx)),
  "orders.get": proc(IdSchema, (ctx, i) => getOrder(ctx, i)),
  "orders.requestReturn": proc(ReturnSchema, (ctx, i) => requestReturn(ctx, i)),
  "account.payments": proc(EmptySchema, (ctx) => myPayments(ctx)),

  "schemes.plans": proc(EmptySchema, (ctx) => listPlans(ctx)),
  "schemes.calculate": proc(CalcSchema, (ctx, i) => calculate(ctx, i)),
  "schemes.mine": proc(EmptySchema, (ctx) => mySchemes(ctx)),
  "schemes.get": proc(IdSchema, (ctx, i) => myScheme(ctx, i)),
  "schemes.enrol": proc(EnrolSchema, (ctx, i) => enrol(ctx, i)),
  "schemes.pay": proc(InstalmentSchema, (ctx, i) => payInstalment(ctx, i)),
  "schemes.close": proc(IdSchema, (ctx, i) => closeEarly(ctx, i)),

  "admin.dashboard": proc(EmptySchema, (ctx) => dashboard(ctx)),
  "admin.orders": proc(EmptySchema, (ctx) => listOrders(ctx)),
  "admin.advanceOrder": proc(OrderStatusSchema, (ctx, i) => advanceOrder(ctx, i)),
  "admin.customers": proc(EmptySchema, (ctx) => listCustomers(ctx)),
  "admin.reveal": proc(RevealSchema, (ctx, i) => revealPii(ctx, i)),
  "admin.audit": proc(EmptySchema, (ctx) => auditLog(ctx)),
  "admin.publishBoard": proc(PublishBoardSchema, (ctx, i) => publishBoard(ctx, i)),
  "admin.settings": proc(SettingsInputSchema, (ctx, i) => saveSettings(ctx, i)),
  "admin.schemes": proc(EmptySchema, (ctx) => schemesOverview(ctx)),
  "admin.savePlan": proc(PlanSchema, (ctx, i) =>
    savePlan(ctx, i as SchemePlan & { isNew?: boolean }),
  ),
  "admin.resolveReturn": proc(ResolveReturnSchema, (ctx, i) => resolveReturn(ctx, i)),
  "admin.customer": proc(IdSchema, (ctx, i) => customerProfile(ctx, i)),
  "admin.products": proc(EmptySchema, (ctx) => adminProducts(ctx)),
  "admin.product": proc(IdSchema, (ctx, i) => adminProduct(ctx, i)),
  "admin.saveProduct": proc(ProductInputSchema, (ctx, i) =>
    saveProduct(ctx, i as unknown as ProductInput),
  ),
  "admin.inventory": proc(EmptySchema, (ctx) => inventory(ctx)),
  "admin.adjustStock": proc(AdjustStockSchema, (ctx, i) => adjustStock(ctx, i)),
  "admin.rateImpact": proc(RateImpactSchema, (ctx, i) => rateImpact(ctx, i)),
  "admin.rateBoards": proc(EmptySchema, (ctx) => rateBoards(ctx)),
  "admin.cancelBoard": proc(IdSchema, (ctx, i) => cancelBoard(ctx, i)),
  "admin.payments": proc(EmptySchema, (ctx) => payments(ctx)),
  "admin.reports": proc(ReportsSchema, (ctx, i) => reports(ctx, i)),

  "demo.timeTravel": proc(TimeTravelSchema, (ctx, i) => timeTravel(ctx, i)),
} as const;

export type Procedures = typeof procedures;
export type ProcName = keyof Procedures;
export type ProcInput<N extends ProcName> = z.input<Procedures[N]["input"]>;
type Raw<N extends ProcName> = Awaited<ReturnType<Procedures[N]["handler"]>>;
/** Handlers may return a bare value or a Result; callers always see the success type. */
export type ProcOutput<N extends ProcName> =
  Raw<N> extends Result<infer T, DomainError> ? T : Raw<N>;

const isResult = (x: unknown): x is Result<unknown> =>
  typeof x === "object" &&
  x !== null &&
  "ok" in x &&
  typeof (x as { ok: unknown }).ok === "boolean";

export const isProcName = (s: string): s is ProcName => Object.hasOwn(procedures, s);

/** Validate, run, and normalise to a JSON-safe Result. Never throws for domain errors. */
export async function invoke<N extends ProcName>(
  ctx: Ctx,
  name: N,
  rawInput: unknown,
): Promise<Result<ProcOutput<N>>> {
  const p = procedures[name] as unknown as Procedure<z.ZodType, unknown>;
  const parsed = p.input.safeParse(rawInput ?? {});
  if (!parsed.success) {
    return err({
      code: "VALIDATION",
      issues: parsed.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`),
    });
  }
  try {
    const out = await p.handler(ctx, parsed.data);
    return (isResult(out) ? out : ok(out)) as Result<ProcOutput<N>>;
  } catch (e) {
    if (e instanceof DomainException) return err(e.error);
    throw e;
  }
}
