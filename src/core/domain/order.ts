/** Orders, payments and invoices (PRD E/F). Lines keep the exact breakup that was charged. */
import type { Address } from "./identity";
import type { Purity } from "./metal";
import type { Breakup } from "./pricing";
import type { Milligrams, Paise } from "./units";

export type OrderStatus =
  | "pending_payment"
  | "payment_failed"
  | "paid"
  | "packed"
  | "shipped"
  | "delivered"
  | "return_requested"
  | "refunded"
  | "cancelled";

/** A buyer's return or exchange request (OJS-X). Exchange settles as a credit note at the same value. */
export interface ReturnRequest {
  kind: "return" | "exchange";
  reason: string;
  at: string;
  resolution?: { approved: boolean; note?: string; at: string; by: string };
}

export interface Refund {
  amount: Paise;
  /** Back to the original payment method(s), or a credit note for an exchange. */
  to: "original" | "credit-note";
  ref: string;
  at: string;
}

export interface OrderLine {
  productId: string;
  variantId: string;
  name: string;
  slug: string;
  sku: string;
  huid?: string;
  purity: Purity;
  detail: string;
  qty: number;
  quoteId: string;
  breakup: Breakup;
}

export type PayMethod = "upi" | "card" | "netbanking" | "scheme";

export interface Payment {
  id: string;
  method: PayMethod;
  amount: Paise;
  status: "pending" | "succeeded" | "failed";
  ref: string;
  at: string;
  /** For scheme payments: what was drawn from which passbook. */
  scheme?: { enrolmentId: string; number: string; cash: Paise; mg: Milligrams; waiver: Paise };
  failure?: string;
}

export interface Order {
  id: string;
  /** Customer-facing, e.g. SW-260042. */
  number: string;
  userId?: string;
  contact: { name: string; phone: string; email: string };
  shipTo: Address;
  pan?: string;
  lines: OrderLine[];
  totals: {
    /** Sum of line totals incl. GST, after any scheme making waiver. */
    total: Paise;
    savings: Paise;
    schemeCredit: Paise;
    payable: Paise;
  };
  payments: Payment[];
  status: OrderStatus;
  timeline: { status: OrderStatus; at: string; note?: string }[];
  idempotencyKey: string;
  createdAt: string;
  /** GST invoice number, assigned when payment succeeds: SW/26-27/000123. */
  invoiceNumber?: string;
  returnRequest?: ReturnRequest;
  refund?: Refund;
}

/** Indian financial year label for a date: 2026-11-28 → "26-27". */
export function financialYear(date: string): string {
  const [y, m] = date.split("-").map(Number) as [number, number];
  const start = m >= 4 ? y : y - 1;
  return `${String(start % 100).padStart(2, "0")}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** Allowed status moves; anything else is refused. */
export const ORDER_FLOW: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["paid", "payment_failed", "cancelled"],
  payment_failed: ["paid", "cancelled"],
  paid: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["return_requested"],
  return_requested: ["refunded", "delivered"],
  refunded: [],
  cancelled: [],
};
