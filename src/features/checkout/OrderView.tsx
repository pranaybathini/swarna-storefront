"use client";
/**
 * Order confirmation and GST tax invoice (PRD E6, F). The invoice is the same record the order
 * was charged on: every line keeps its exact breakup, so it never re-computes a price.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { Check, Printer } from "lucide-react";
import { rpc, useRpc } from "@/api/hooks";
import { formatGrams, formatINR, formatRate } from "@/core/domain/format";
import { STATES } from "@/core/domain/gst";
import { PURITIES } from "@/core/domain/metal";
import type { Order, OrderStatus } from "@/core/domain/order";
import type { TaxLine } from "@/core/domain/pricing";
import type { Paise } from "@/core/domain/units";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/cn";
import { errorText, Notice } from "@/ui/form";
import { addressLine } from "./AddressForm";

const STEPS: { s: OrderStatus; label: string }[] = [
  { s: "paid", label: "Confirmed" },
  { s: "packed", label: "Packed" },
  { s: "shipped", label: "Shipped" },
  { s: "delivered", label: "Delivered" },
];

/** Demo seller details. Swarna is fictional; the GSTIN is a format example, not a registration. */
const SELLER = {
  name: "Swarna Jewellers (demo)",
  address: "Road No. 36, Jubilee Hills, Hyderabad, Telangana 500033",
  gstin: "36AAAAA0000A1Z5",
  state: "36" as const,
};

const date = (iso: string, time = false) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(time ? { hour: "numeric", minute: "2-digit" } : {}),
    timeZone: "Asia/Kolkata",
  });

export function OrderView({ id }: { id: string }) {
  const qc = useQueryClient();
  const q = useRpc("orders.get", { id });
  const o = q.data;
  const pending = o?.payments.some((p) => p.method !== "scheme" && p.status === "pending");

  // A UPI collect request settles a little later: ask the gateway every few seconds.
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(async () => {
      const next = await rpc("checkout.refresh", { id });
      qc.setQueryData(["orders.get", { id }], next);
    }, 3000);
    return () => clearInterval(t);
  }, [pending, id, qc]);

  if (q.isError)
    return (
      <div className="mx-auto max-w-xl px-4 py-24">
        <Notice tone="error">{errorText(q.error)}</Notice>
      </div>
    );
  if (!o) return <div className="min-h-[60vh]" aria-busy />;

  return (
    <div className="mx-auto max-w-[960px] px-4 pt-10 pb-24 sm:px-6 print:p-0">
      <Suspense>
        <Headline o={o} pending={!!pending} />
      </Suspense>

      {o.status !== "pending_payment" &&
      o.status !== "payment_failed" &&
      o.status !== "cancelled" ? (
        <ol className="mt-10 grid grid-cols-4 gap-2 print:hidden" aria-label="Order progress">
          {STEPS.map((st, i) => {
            const at = o.timeline.find((t) => t.status === st.s)?.at;
            return (
              <li key={st.s} className="min-w-0">
                <div className={cn("h-1 rounded-full", at ? "bg-ink" : "bg-hairline")} />
                <p className={cn("mt-2 text-sm", at ? "text-ink" : "text-muted")}>{st.label}</p>
                <p className="num text-xs text-muted">
                  {at ? date(at) : i === 3 ? "In 4–6 days" : ""}
                </p>
              </li>
            );
          })}
        </ol>
      ) : null}

      {o.invoiceNumber ? <Invoice o={o} /> : null}
      <div className="mt-8 flex flex-wrap gap-3 print:hidden">
        {o.invoiceNumber ? (
          <button className="btn btn-secondary" onClick={() => window.print()}>
            <Printer className="size-4" /> Print or save the invoice
          </button>
        ) : null}
        <Link href="/account" className="btn btn-secondary">
          Your orders
        </Link>
        <Link href="/jewellery" className="btn btn-secondary">
          Keep browsing
        </Link>
      </div>
    </div>
  );
}

function Headline({ o, pending }: { o: Order; pending: boolean }) {
  const fresh = useSearchParams().get("new") === "1";
  const first = o.contact.name.split(" ")[0];
  if (o.status === "payment_failed")
    return (
      <header>
        <h1 className="font-display text-display-l">Payment didn&apos;t go through</h1>
        <p className="mt-3 text-muted">
          Order {o.number} is saved, and no money was taken. {o.payments.at(-1)?.failure}
        </p>
      </header>
    );
  if (o.status === "pending_payment")
    return (
      <header>
        <h1 className="font-display text-display-l">
          {pending ? "Waiting for your bank" : "Awaiting payment"}
        </h1>
        <p className="mt-3 text-muted" aria-live="polite">
          {pending
            ? "Approve the request in your UPI app. This page updates by itself."
            : `Order ${o.number} hasn't been paid yet.`}
        </p>
      </header>
    );
  return (
    <header className="print:hidden">
      <p className="flex items-center gap-2 text-panna">
        <Check className="size-5" aria-hidden />{" "}
        <span className="micro">{o.status === "cancelled" ? "Cancelled" : "Paid"}</span>
      </p>
      <h1 className="mt-2 font-display text-display-l">
        {fresh ? `Thank you, ${first}.` : `Order ${o.number}`}
      </h1>
      <p className="mt-3 max-w-[60ch] text-body-l text-muted">
        {fresh ? `Order ${o.number} is confirmed. ` : ""}It goes out insured to {o.shipTo.city}, and
        we&apos;ll send updates to {o.contact.email}.
      </p>
    </header>
  );
}

function Invoice({ o }: { o: Order }) {
  const inter = o.lines[0]?.breakup.interState ?? false;
  const taxes = new Map<string, TaxLine>();
  for (const l of o.lines)
    for (const t of l.breakup.taxes) {
      const k = `${t.kind}-${t.rate}`;
      const prev = taxes.get(k);
      taxes.set(
        k,
        prev
          ? { ...t, base: (prev.base + t.base) as Paise, amount: (prev.amount + t.amount) as Paise }
          : t,
      );
    }
  const taxable = o.lines.reduce((s, l) => s + l.breakup.taxableTotal, 0) as Paise;
  const round = o.lines.reduce((s, l) => s + l.breakup.roundOff, 0) as Paise;
  const paidAt = o.timeline.find((t) => t.status === "paid")?.at ?? o.createdAt;

  return (
    <article
      aria-label="Tax invoice"
      className="mt-12 rounded-xs border border-hairline-strong bg-bg p-6 sm:p-8 print:mt-0 print:border-0 print:p-0"
    >
      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-hairline pb-6">
        <div>
          <p className="font-display text-h3">Tax invoice</p>
          <p className="num mt-1 text-sm">{o.invoiceNumber}</p>
          <p className="num text-sm text-muted">
            {date(paidAt)} · Order {o.number}
          </p>
        </div>
        <div className="text-right text-sm">
          <p className="font-medium">{SELLER.name}</p>
          <p className="max-w-[28ch] text-muted">{SELLER.address}</p>
          <p className="num text-muted">GSTIN {SELLER.gstin}</p>
        </div>
      </header>
      <div className="grid gap-6 border-b border-hairline py-6 text-sm sm:grid-cols-2">
        <div>
          <p className="micro text-muted">Billed and shipped to</p>
          <p className="mt-1 font-medium">{o.shipTo.name}</p>
          <p className="text-muted">{addressLine(o.shipTo)}</p>
          {o.pan ? <p className="num text-muted">PAN {o.pan}</p> : null}
        </div>
        <div className="sm:text-right">
          <p className="micro text-muted">Place of supply</p>
          <p className="mt-1">
            {STATES[o.shipTo.state]} ({o.shipTo.state})
          </p>
          <p className="text-muted">{inter ? "Inter-state: IGST" : "Intra-state: CGST + SGST"}</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="num w-full min-w-[36rem] text-sm">
          <thead>
            <tr className="border-b border-hairline text-left text-muted">
              <th className="py-3 pr-4 font-normal">Item · HSN 7113</th>
              <th className="py-3 pr-4 text-right font-normal">Net wt</th>
              <th className="py-3 pr-4 text-right font-normal">Rate</th>
              <th className="py-3 pr-4 text-right font-normal">Metal</th>
              <th className="py-3 pr-4 text-right font-normal">Making</th>
              <th className="py-3 pr-4 text-right font-normal">Stones etc.</th>
              <th className="py-3 text-right font-normal">Taxable</th>
            </tr>
          </thead>
          <tbody>
            {o.lines.map((l) => {
              const b = l.breakup;
              const waived = b.discounts
                .filter((d) => d.component === "making")
                .reduce((s, d) => s + d.amount, 0);
              return (
                <tr key={l.variantId} className="border-b border-hairline align-top">
                  <td className="py-3 pr-4">
                    <span className="font-sans">{l.name}</span>
                    {l.qty > 1 ? ` × ${l.qty}` : ""}
                    <span className="block text-xs text-muted">
                      {PURITIES[l.purity].label} · {l.sku}
                      {l.huid ? ` · HUID ${l.huid}` : ""}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-right">
                    {formatGrams((b.netWeight * b.qty) as never)}
                  </td>
                  <td className="py-3 pr-4 text-right">{formatRate(b.rate)}</td>
                  <td className="py-3 pr-4 text-right">{formatINR(b.components.metal)}</td>
                  <td className="py-3 pr-4 text-right">
                    {formatINR(b.taxable.making)}
                    {waived ? (
                      <span className="block text-xs text-muted">
                        waived {formatINR(waived as Paise)}
                      </span>
                    ) : null}
                  </td>
                  <td className="py-3 pr-4 text-right">
                    {formatINR((b.taxable.stones + b.taxable.other) as Paise)}
                  </td>
                  <td className="py-3 text-right">{formatINR(b.taxableTotal)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <dl className="num ml-auto mt-4 max-w-sm space-y-1.5 text-sm">
        <div className="flex justify-between">
          <dt>Taxable value</dt>
          <dd>{formatINR(taxable)}</dd>
        </div>
        {[...taxes.values()].map((t) => (
          <div key={`${t.kind}-${t.rate}`} className="flex justify-between">
            <dt>
              {t.kind} @ {(t.rate / 100).toFixed(t.rate % 100 ? 1 : 0)}%
            </dt>
            <dd>{formatINR(t.amount, { paise: true })}</dd>
          </div>
        ))}
        {round ? (
          <div className="flex justify-between text-muted">
            <dt>Round-off</dt>
            <dd>{formatINR(round, { paise: true, sign: true })}</dd>
          </div>
        ) : null}
        <div className="flex justify-between border-t border-hairline pt-2 text-base font-medium">
          <dt>Invoice total</dt>
          <dd>{formatINR(o.totals.total)}</dd>
        </div>
        {o.payments
          .filter((p) => p.status === "succeeded")
          .map((p) => (
            <div key={p.id} className="flex justify-between text-muted">
              <dt>
                {p.method === "scheme"
                  ? `Swarna scheme ${p.ref}`
                  : p.method === "upi"
                    ? "UPI"
                    : p.method === "card"
                      ? "Card"
                      : "Net banking"}
              </dt>
              <dd>{formatINR(p.amount)}</dd>
            </div>
          ))}
      </dl>
      <p className="mt-8 text-xs text-muted">
        Every piece is BIS hallmarked; verify the HUID in the BIS Care app. Prices were fixed at the
        rate shown, published {date(o.lines[0]!.breakup.rateAt, true)} IST. This is a demo invoice
        for a fictional store.
      </p>
    </article>
  );
}
