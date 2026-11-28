"use client";
/**
 * Checkout (PRD E). One page, sections in the order a buyer thinks: who it's for, where it goes,
 * how to pay. The summary on the right is always the server's price, never the bag's guess.
 *
 *  - The price the visitor saw is held for the quote window; the countdown says so plainly.
 *  - Moving the delivery state re-prices, since it changes CGST+SGST to IGST.
 *  - A matured Swarna scheme shows up as a way to pay, with the making waiver spelled out.
 *  - Placing is idempotent: a double tap or a retry after a failed payment never makes two orders.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Check, Clock, Lock } from "lucide-react";
import { rpc, useRpc } from "@/api/hooks";
import { formatGrams, formatINR } from "@/core/domain/format";
import { STATES } from "@/core/domain/gst";
import type { Address } from "@/core/domain/identity";
import { DomainException } from "@/core/domain/result";
import type { Paise } from "@/core/domain/units";
import { signIn, useMe } from "@/features/account/session";
import { bag, useBag } from "@/features/bag/store";
import { cn } from "@/lib/cn";
import { errorText, fieldErrors, Notice, TextInput } from "@/ui/form";
import { AddressForm, addressComplete, addressLine, EMPTY_ADDRESS } from "./AddressForm";
import { PaymentPicker, payReady, type PayChoice } from "./PaymentPicker";

// A one-second clock shared by every countdown; null while prerendering.
const tick = (cb: () => void) => {
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
};
const second = () => Math.floor(Date.now() / 1000);

function useCountdown(until: string | undefined) {
  const now = useSyncExternalStore(tick, second, () => null);
  if (!until || now === null) return null;
  return Math.max(0, Math.floor(Date.parse(until) / 1000) - now);
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function Checkout() {
  const router = useRouter();
  const qc = useQueryClient();
  const { lines } = useBag();
  const { user, loading: meLoading } = useMe();

  const [contact, setContact] = useState({ name: "", phone: "", email: "" });
  const [ship, setShip] = useState<Address>(EMPTY_ADDRESS);
  const [savedIdx, setSavedIdx] = useState<number | "new">(0);
  const [enrolmentId, setEnrolmentId] = useState<string>();
  const [pan, setPan] = useState("");
  const [pay, setPay] = useState<PayChoice>({ method: "upi", instrument: "success@swarna" });
  // One key per checkout attempt, made on first submit (never during prerender).
  const key = useRef<string | null>(null);
  const [orderId, setOrderId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [moved, setMoved] = useState<{ from: number; to: number }>();

  // Prefill from the account once it's known (adjusting state during render, not in an effect).
  const [filledFor, setFilledFor] = useState<string | null>(null);
  if (user && filledFor !== user.id) {
    setFilledFor(user.id);
    setContact({
      name: user.kyc?.fullName ?? user.name ?? "",
      phone: user.phone,
      email: user.kyc?.email ?? user.email ?? "",
    });
    const a = user.addresses[0];
    if (a) setShip(a);
    setSavedIdx(a ? 0 : "new");
  }

  const schemes = useRpc("schemes.mine", {}, { enabled: !!user });
  const redeemable = (schemes.data ?? []).filter(
    (s) => s.passbook.phase === "redeemable" && (s.passbook.cash > 0 || s.passbook.mg > 0),
  );

  const input = useMemo(
    () => ({
      lines: lines.map((l) => ({
        productId: l.productId,
        variantId: l.variantId,
        qty: l.qty,
        ...(l.quoteId ? { quoteId: l.quoteId } : {}),
      })),
      shipState: ship.state,
      ...(enrolmentId ? { enrolmentId } : {}),
    }),
    [lines, ship.state, enrolmentId],
  );
  const preview = useRpc("checkout.preview", input, {
    enabled: lines.length > 0,
    refetchInterval: 60_000,
    placeholderData: (p) => p,
  });
  const p = preview.data;
  const left = useCountdown(p?.expiresAt);

  // Hold the price from here on: remember the quote each line is now priced on.
  useEffect(() => {
    for (const l of p?.lines ?? []) bag.hold(l.variantId, l.quoteId);
  }, [p]);
  useEffect(() => {
    if (left === 0) void preview.refetch();
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps -- refetch is stable

  if (lines.length === 0 && !orderId) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="font-display text-display-l">Your bag is empty</h1>
        <p className="mt-3 text-muted">
          Find something you love first. Every price shows exactly what it&apos;s made of.
        </p>
        <Link href="/jewellery" className="btn btn-primary mt-8">
          See the jewellery
        </Link>
      </div>
    );
  }

  const contactOk =
    contact.name.trim().length >= 2 &&
    /^[6-9]\d{9}$/.test(contact.phone) &&
    /^\S+@\S+\.\S+$/.test(contact.email);
  const shipOk = addressComplete(ship);
  const panOk = !p?.panRequired || /^[A-Z]{3}[PCHFATBLJG][A-Z]\d{4}[A-Z]$/.test(pan.toUpperCase());
  const payable = p?.payable ?? 0;
  const ready = !!p && contactOk && shipOk && panOk && (payable === 0 || payReady(pay));

  const submit = async () => {
    if (!p) return;
    setBusy(true);
    setError(undefined);
    setErrs({});
    setMoved(undefined);
    try {
      let id = orderId;
      key.current ??= crypto.randomUUID();
      if (!id) {
        const o = await rpc("checkout.place", {
          ...input,
          contact,
          shipTo: ship,
          ...(p.panRequired ? { pan: pan.toUpperCase() } : {}),
          idempotencyKey: key.current,
          expectedTotal: p.total,
        });
        id = o.id;
        setOrderId(id);
        if (o.status === "paid") return finish(id);
      }
      const paid = await rpc("checkout.pay", { orderId: id, ...pay });
      if (paid.status === "payment_failed") {
        setError(
          paid.payments.at(-1)?.failure ?? "The payment didn't go through. No money was taken.",
        );
        return;
      }
      finish(id);
    } catch (e) {
      if (e instanceof DomainException && e.error.code === "PRICE_CHANGED") {
        setMoved({ from: e.error.from, to: e.error.to });
        await preview.refetch();
      } else {
        setErrs(fieldErrors(e));
        setError(errorText(e));
      }
    } finally {
      setBusy(false);
    }
  };
  const finish = (id: string) => {
    bag.clear();
    void qc.invalidateQueries();
    router.push(`/orders/${id}?new=1`);
  };

  const locked = p?.lines.some((l) => l.locked);
  const scheme = p?.scheme;

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-8 pb-28 sm:px-6 lg:pt-12">
      <h1 className="font-display text-display-l">Checkout</h1>
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-14">
        <div className="min-w-0 space-y-10">
          {/* 1 · contact */}
          <Section n={1} title="Your details" done={contactOk}>
            {!user && !meLoading ? (
              <p className="mb-5 text-sm text-muted">
                Have an account or a Swarna scheme?{" "}
                <button
                  type="button"
                  className="link text-ink"
                  onClick={() =>
                    signIn.open(
                      "Sign in to use saved addresses, or to pay with a matured Swarna scheme.",
                    )
                  }
                >
                  Sign in
                </button>
                . Or carry on as a guest.
              </p>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput
                label="Full name"
                autoComplete="name"
                value={contact.name}
                onChange={(e) => setContact({ ...contact, name: e.target.value })}
                error={errs.contact}
                required
              />
              <TextInput
                label="Mobile"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={10}
                value={contact.phone}
                readOnly={!!user}
                onChange={(e) =>
                  setContact({ ...contact, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })
                }
                hint={user ? "Your sign-in number." : "For order updates."}
                required
              />
              <TextInput
                className="sm:col-span-2"
                label="Email"
                type="email"
                autoComplete="email"
                value={contact.email}
                onChange={(e) => setContact({ ...contact, email: e.target.value.trim() })}
                hint="Your tax invoice is sent here."
                required
              />
            </div>
          </Section>

          {/* 2 · delivery */}
          <Section n={2} title="Delivery" done={shipOk}>
            {user && user.addresses.length ? (
              <div role="radiogroup" aria-label="Saved addresses" className="mb-5 grid gap-2">
                {user.addresses.map((a, i) => (
                  <label
                    key={i}
                    className={cn(
                      "flex gap-3 rounded-xs border p-4",
                      savedIdx === i ? "border-ink" : "border-hairline",
                    )}
                  >
                    <input
                      type="radio"
                      name="saved"
                      className="mt-1"
                      checked={savedIdx === i}
                      onChange={() => (setSavedIdx(i), setShip(a))}
                    />
                    <span>
                      <span className="font-medium">{a.name}</span>{" "}
                      <span className="num text-sm text-muted">{a.phone}</span>
                      <span className="block text-sm text-muted">{addressLine(a)}</span>
                    </span>
                  </label>
                ))}
                <label
                  className={cn(
                    "flex gap-3 rounded-xs border p-4",
                    savedIdx === "new" ? "border-ink" : "border-hairline",
                  )}
                >
                  <input
                    type="radio"
                    name="saved"
                    checked={savedIdx === "new"}
                    onChange={() => (
                      setSavedIdx("new"),
                      setShip({ ...EMPTY_ADDRESS, name: contact.name, phone: contact.phone })
                    )}
                  />
                  <span>A different address</span>
                </label>
              </div>
            ) : null}
            {!user || !user.addresses.length || savedIdx === "new" ? (
              <AddressForm
                value={ship}
                onChange={setShip}
                errors={errs.shipTo ? { line1: errs.shipTo } : {}}
              />
            ) : null}
            <p className="mt-4 text-sm text-muted">
              Insured delivery, free across India, in tamper-evident packaging. You sign for it.
            </p>
          </Section>

          {/* 3 · scheme */}
          {redeemable.length ? (
            <Section n={3} title="Pay with your Swarna scheme" done={!!enrolmentId}>
              <div className="grid gap-2">
                {redeemable.map((s) => {
                  const on = enrolmentId === s.enrolment.id;
                  return (
                    <label
                      key={s.enrolment.id}
                      className={cn(
                        "flex gap-3 rounded-xs border p-4",
                        on ? "border-ink bg-surface" : "border-hairline",
                      )}
                    >
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={on}
                        onChange={() => setEnrolmentId(on ? undefined : s.enrolment.id)}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{s.enrolment.planName}</span>{" "}
                        <span className="num text-sm text-muted">{s.enrolment.number}</span>
                        <span className="num block text-sm">
                          {s.passbook.cash > 0 ? formatINR(s.passbook.cash) : null}
                          {s.passbook.cash > 0 && s.passbook.mg > 0 ? " + " : null}
                          {s.passbook.mg > 0
                            ? `${formatGrams(s.passbook.mg)} of 22K, worth ${formatINR((s.valueToday - s.passbook.cash) as Paise)} today`
                            : null}
                        </span>
                        <span className="block text-sm text-muted">
                          {s.enrolment.terms.kind === "value" && !s.passbook.benefitForfeited
                            ? "Making charges waived on jewellery worth up to your balance."
                            : "Your gold pays at today's rate."}{" "}
                          Redeem by{" "}
                          {new Date(s.passbook.redeemUntil).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "long",
                          })}
                          .
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </Section>
          ) : null}

          {/* PAN, only when the law asks */}
          {p?.panRequired ? (
            <Section n={redeemable.length ? 4 : 3} title="PAN" done={panOk}>
              <TextInput
                label="PAN"
                autoComplete="off"
                maxLength={10}
                value={pan}
                onChange={(e) => setPan(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                hint={`Income-tax rules ask for PAN on purchases of ${formatINR(p.panThreshold)} or more. It's printed on your invoice and nowhere else.`}
                error={errs.pan}
                className="max-w-xs [&_input]:uppercase"
              />
            </Section>
          ) : null}

          {/* payment */}
          <Section
            n={(redeemable.length ? 4 : 3) + (p?.panRequired ? 1 : 0)}
            title="Payment"
            done={false}
          >
            {payable === 0 && scheme ? (
              <p>Your scheme covers the whole amount. Nothing more to pay.</p>
            ) : (
              <PaymentPicker value={pay} onChange={setPay} />
            )}
          </Section>
        </div>

        {/* summary */}
        <aside className="lg:sticky lg:top-24 lg:self-start" aria-label="Order summary">
          <div className="rounded-xs bg-surface p-6">
            <h2 className="micro text-muted">Order summary</h2>
            {preview.isError && !p ? (
              <Notice tone="error" className="mt-4">
                {errorText(preview.error)}
              </Notice>
            ) : null}
            <ul className="mt-4 divide-y divide-hairline">
              {(p?.lines ?? []).map((l) => (
                <li key={l.variantId} className="flex justify-between gap-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate">
                      {l.name}
                      {l.qty > 1 ? <span className="num text-muted"> × {l.qty}</span> : null}
                    </span>
                    <span className="block text-sm text-muted">{l.detail}</span>
                  </span>
                  <span className="num shrink-0">{formatINR(l.breakup.total)}</span>
                </li>
              ))}
              {!p ? <li className="h-16 animate-pulse" /> : null}
            </ul>
            {p ? (
              <dl className="num mt-2 space-y-1.5 border-t border-hairline pt-4 text-sm">
                <Row
                  k="Metal, making and stones"
                  v={formatINR(p.lines.reduce((s, l) => s + l.breakup.taxableTotal, 0) as Paise)}
                />
                <Row
                  k={p.interState ? `IGST, delivery to ${STATES[ship.state]}` : "CGST + SGST"}
                  v={formatINR(p.lines.reduce((s, l) => s + l.breakup.taxTotal, 0) as Paise, {
                    paise: true,
                  })}
                />
                {scheme?.waiver ? (
                  <p className="text-xs text-accent-text">
                    Includes {formatINR(scheme.waiver)} of making charges waived by{" "}
                    {scheme.planName}.
                  </p>
                ) : p.savings > 0 ? (
                  <Row k="You save" v={formatINR(p.savings as Paise)} muted />
                ) : null}
                <div className="flex items-baseline justify-between pt-3 text-base">
                  <dt>Total, incl. GST</dt>
                  <dd className="text-h3">{formatINR(p.total)}</dd>
                </div>
                {scheme?.credit ? (
                  <>
                    <Row k={`Paid from ${scheme.planName}`} v={`− ${formatINR(scheme.credit)}`} />
                    {scheme.mg ? (
                      <p className="text-xs text-muted">
                        {formatGrams(scheme.mg)} at {formatINR(scheme.rate!)}/g
                        {scheme.cash ? `, plus ${formatINR(scheme.cash)} cash` : ""}
                      </p>
                    ) : null}
                    <div className="flex items-baseline justify-between pt-2 text-base font-medium">
                      <dt>To pay now</dt>
                      <dd>{formatINR(p.payable)}</dd>
                    </div>
                  </>
                ) : null}
              </dl>
            ) : null}
            {p && left !== null ? (
              <p
                className={cn(
                  "mt-4 flex items-center gap-2 text-sm",
                  left < 120 ? "text-kumkum" : "text-muted",
                )}
                aria-live={left < 60 ? "polite" : "off"}
              >
                {locked ? (
                  <Lock className="size-4" aria-hidden />
                ) : (
                  <Clock className="size-4" aria-hidden />
                )}
                {left > 0 ? (
                  <span>
                    Price held for <span className="num">{mmss(left)}</span>, whatever the rate
                    does.
                  </span>
                ) : (
                  <span>Updating to today&apos;s rate…</span>
                )}
              </p>
            ) : null}
            {p?.requoted.length ? (
              <Notice className="mt-3">
                The price you saw earlier had expired, so this is today&apos;s rate.
              </Notice>
            ) : null}
          </div>

          {moved ? (
            <Notice className="mt-4">
              The rate moved before you paid: {formatINR(moved.from as Paise)} is now{" "}
              <span className="font-medium">{formatINR(moved.to as Paise)}</span>. Review and pay
              again when ready.
            </Notice>
          ) : null}
          {error ? (
            <Notice tone="error" className="mt-4">
              {error}
            </Notice>
          ) : null}

          <button
            className="btn btn-primary mt-4 hidden w-full lg:flex"
            disabled={!ready || busy}
            onClick={() => void submit()}
          >
            {busy
              ? "Working…"
              : payable === 0 && p
                ? "Place order"
                : `Pay ${p ? formatINR(p.payable) : ""}`}
          </button>
          <p className="mt-3 hidden text-xs text-muted lg:block">
            Hallmarked and HUID-registered. 15-day returns, and lifetime exchange at the day&apos;s
            gold rate.
          </p>
        </aside>
      </div>

      {/* mobile pay bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-bg/95 px-4 py-3 backdrop-blur-[6px] lg:hidden">
        <button
          className="btn btn-primary w-full"
          disabled={!ready || busy}
          onClick={() => void submit()}
        >
          {busy
            ? "Working…"
            : payable === 0 && p
              ? "Place order"
              : `Pay ${p ? formatINR(p.payable) : ""}`}
        </button>
      </div>
    </div>
  );
}

function Section({
  n,
  title,
  done,
  children,
}: {
  n: number;
  title: string;
  done: boolean;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`step-${n}`}>
      <h2
        id={`step-${n}`}
        className="mb-5 flex items-center gap-3 border-b border-hairline pb-3 text-h3"
      >
        <span
          aria-hidden
          className={cn(
            "num grid size-7 place-items-center rounded-full text-sm",
            done ? "bg-ink text-bg" : "border border-hairline-strong text-muted",
          )}
        >
          {done ? <Check className="size-4" /> : n}
        </span>
        <span className="font-display">{title}</span>
      </h2>
      {children}
    </section>
  );
}

function Row({ k, v, muted }: { k: string; v: string; muted?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-4", muted && "text-muted")}>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}
