"use client";
/**
 * The passbook (ADR-0005): every month, every rupee and every milligram, explained entry by
 * entry. It is a fold over an append-only ledger, so what you see is what you're owed.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Suspense, useState } from "react";
import { ArrowRight, Check, Gift } from "lucide-react";
import { rpc, useRpc } from "@/api/hooks";
import { formatGrams, formatINR, formatRate } from "@/core/domain/format";
import type { LedgerEntry, MonthLine, Passbook as PB } from "@/core/domain/scheme";
import type { Paise } from "@/core/domain/units";
import type { SchemeView } from "@/core/use-cases/schemes";
import { signIn, useMe } from "@/features/account/session";
import { PaymentPicker, payReady, type PayChoice } from "@/features/checkout/PaymentPicker";
import { cn } from "@/lib/cn";
import { errorText, Notice, TextInput } from "@/ui/form";
import { BalanceBuys, GoldGrowth } from "./Insights";

const fmt = (d: string, year = true) =>
  new Date(d.length === 10 ? `${d}T00:00:00` : d).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    ...(year ? { year: "numeric" } : {}),
    timeZone: "Asia/Kolkata",
  });
const g = (mg: number) => formatGrams(mg as never);

const PHASE: Record<PB["phase"], { label: string; tone: string }> = {
  paying: { label: "Paying", tone: "border-hairline-strong" },
  maturing: { label: "All paid, maturing", tone: "border-accent text-accent-text" },
  redeemable: { label: "Ready to redeem", tone: "border-panna bg-panna text-bg" },
  expired: { label: "Redemption window closed", tone: "border-kumkum text-kumkum" },
  redeemed: { label: "Redeemed", tone: "border-hairline-strong text-muted" },
};

export function MySchemes() {
  const { user, loading } = useMe();
  const q = useRpc("schemes.mine", {}, { enabled: !!user });
  if (loading) return <div className="min-h-[60vh]" />;
  return (
    <div className="mx-auto max-w-[1100px] px-4 pt-10 pb-24 sm:px-6">
      <p className="micro text-accent-text">Scheme members</p>
      <h1 className="mt-2 font-display text-display-l">Your passbooks</h1>
      {!user ? (
        <div className="mt-8 max-w-lg">
          <p className="text-muted">
            Sign in with the mobile number you joined with to see your instalments, your gold and
            when you can redeem.
          </p>
          <button
            className="btn btn-primary mt-5"
            onClick={() =>
              signIn.open("Scheme members: sign in with the mobile number you joined with.")
            }
          >
            Member sign-in
          </button>
        </div>
      ) : q.data && q.data.length === 0 ? (
        <div className="mt-8 max-w-lg">
          <p className="text-muted">You haven&apos;t joined a scheme yet.</p>
          <Link href="/schemes" className="btn btn-primary mt-5">
            See the plans
          </Link>
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {(q.data ?? []).map((s) => (
            <li key={s.enrolment.id}>
              <Card s={s} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Card({ s }: { s: SchemeView }) {
  const pb = s.passbook;
  return (
    <Link
      href={`/schemes/my/${s.enrolment.id}`}
      className="group block rounded-xs border border-hairline p-6 transition-colors hover:border-ink"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-display text-h3">{s.enrolment.planName}</p>
          <p className="num text-sm text-muted">{s.enrolment.number}</p>
        </div>
        <span className={cn("rounded-full border px-2.5 py-0.5 text-xs", PHASE[pb.phase].tone)}>
          {PHASE[pb.phase].label}
        </span>
      </div>
      <Progress pb={pb} className="mt-5" />
      <dl className="num mt-5 grid grid-cols-2 gap-4 text-sm">
        <div>
          <dt className="text-muted">{pb.mg ? "Gold held" : "Balance"}</dt>
          <dd className="text-h3">{pb.mg ? g(pb.mg) : formatINR(pb.cash)}</dd>
        </div>
        <div>
          <dt className="text-muted">
            {pb.nextDue ? "Next instalment" : pb.phase === "redeemable" ? "Redeem by" : "Matures"}
          </dt>
          <dd className="text-h3">
            {pb.nextDue
              ? fmt(pb.nextDue.due, false)
              : fmt(pb.phase === "redeemable" ? pb.redeemUntil : pb.maturityDate, false)}
          </dd>
        </div>
      </dl>
      <p className="mt-4 flex items-center gap-1 text-sm text-muted group-hover:text-ink">
        Open passbook <ArrowRight className="size-4" />
      </p>
    </Link>
  );
}

function Progress({ pb, className }: { pb: PB; className?: string }) {
  return (
    <div
      className={cn("flex gap-1", className)}
      aria-label={`${pb.paidCount} of ${pb.months.length} instalments paid`}
      role="img"
    >
      {pb.months.map((m) => (
        <span
          key={m.month}
          className={cn(
            "h-1.5 flex-1 rounded-full",
            m.status === "paid" || m.status === "paid-late"
              ? "bg-ink"
              : m.status === "missed"
                ? "bg-kumkum"
                : m.status === "due"
                  ? "bg-accent"
                  : "bg-hairline-strong",
          )}
        />
      ))}
    </div>
  );
}

export function PassbookView({ id }: { id: string }) {
  const q = useRpc("schemes.get", { id });
  if (q.isError)
    return (
      <div className="mx-auto max-w-xl px-4 py-24">
        <Notice tone="error">{errorText(q.error)}</Notice>
      </div>
    );
  if (!q.data) return <div className="min-h-[70vh]" aria-busy />;
  return (
    <Suspense>
      <Book s={q.data} />
    </Suspense>
  );
}

function Book({ s }: { s: SchemeView }) {
  const fresh = useSearchParams().get("new") === "1";
  const { user } = useMe();
  const e = s.enrolment;
  const pb = s.passbook;
  const own = user?.id === e.userId;
  const weight = e.terms.kind === "weight";

  return (
    <div className="mx-auto max-w-[1100px] px-4 pt-10 pb-24 sm:px-6">
      <Link href="/schemes/my" className="text-sm text-muted hover:text-ink">
        ← Your passbooks
      </Link>
      {fresh ? (
        <Notice tone="success" className="mt-4">
          <Check className="mr-1 inline size-4" /> Welcome to {e.planName}. Your first instalment is
          in{weight ? `, and it's already gold: ${g(pb.mg)}` : ""}. We&apos;ll remind you before
          each one.
        </Notice>
      ) : null}

      <header className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-display-l">{e.planName}</h1>
          <p className="num mt-1 text-muted">
            {e.number} · {formatINR(e.instalment)}
            {e.terms.kind === "flexi" ? " minimum" : ""} a month · started {fmt(e.startDate)}
          </p>
        </div>
        <span className={cn("rounded-full border px-3 py-1 text-sm", PHASE[pb.phase].tone)}>
          {PHASE[pb.phase].label}
        </span>
      </header>

      {/* the figures */}
      <dl className="num mt-8 grid gap-px overflow-hidden rounded-xs bg-hairline sm:grid-cols-3">
        <Figure
          k="You've paid"
          v={formatINR(pb.paidTotal)}
          sub={`${pb.paidCount} of ${e.tenureMonths} instalments`}
        />
        {pb.mg ? (
          <Figure
            k="Gold held, 22K"
            v={g(pb.mg)}
            sub={`+ ${formatINR(pb.cash, { paise: true })} unconverted`}
            accent
          />
        ) : (
          <Figure
            k="Balance"
            v={formatINR(pb.cash)}
            sub={e.terms.kind === "flexi" ? "Becomes gold on your maturity date" : "Held in rupees"}
            accent
          />
        )}
        <Figure k="Worth today" v={formatINR(s.valueToday)} sub={`22K at ${formatINR(s.rate)}/g`} />
      </dl>

      {pb.mg > 0 ? (
        <GoldGrowth s={s} />
      ) : e.terms.kind === "value" && pb.cash > 0 ? (
        <BalanceBuys s={s} />
      ) : null}

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <h2 className="font-display text-h3">Month by month</h2>
          <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {pb.months.map((m) => (
              <Month key={m.month} m={m} weight={weight} />
            ))}
            {e.terms.benefit.kind === "bonus-instalment" ? (
              <li
                className={cn(
                  "rounded-xs border border-dashed p-3 text-sm",
                  pb.benefitForfeited
                    ? "border-hairline text-muted line-through"
                    : "border-accent bg-accent/10",
                )}
              >
                <p className="flex items-center gap-1.5 font-medium">
                  <Gift className="size-4 text-accent-text" aria-hidden /> Month{" "}
                  {e.tenureMonths + 1}
                </p>
                <p className="text-muted">On us, {fmt(pb.maturityDate, false)}</p>
                {pb.bonusPaid ? (
                  <p className="num mt-1">{formatINR(pb.bonusPaid as Paise)} added</p>
                ) : null}
              </li>
            ) : null}
          </ol>
          {pb.benefitForfeited ? (
            <Notice className="mt-4">
              More than {e.terms.maxLate} late instalment{e.terms.maxLate === 1 ? "" : "s"}, so the
              plan&apos;s benefit has lapsed. Everything you paid is still yours.
            </Notice>
          ) : null}

          <h2 className="mt-12 font-display text-h3">Ledger</h2>
          <p className="mt-1 text-sm text-muted">
            Every entry, in order. Nothing is ever edited; corrections would appear as new lines.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="num w-full min-w-[34rem] text-sm">
              <thead>
                <tr className="border-b border-hairline text-left text-muted">
                  <th className="py-2 pr-4 font-normal">Date</th>
                  <th className="py-2 pr-4 font-normal">Entry</th>
                  <th className="py-2 pr-4 text-right font-normal">Amount</th>
                  {weight || e.terms.kind === "flexi" ? (
                    <th className="py-2 pr-4 text-right font-normal">Rate</th>
                  ) : null}
                  {weight || e.terms.kind === "flexi" ? (
                    <th className="py-2 text-right font-normal">Gold</th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {s.entries.map((x) => (
                  <Entry key={x.id} x={x} gold={weight || e.terms.kind === "flexi"} />
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="order-first space-y-4 lg:order-none lg:sticky lg:top-24 lg:self-start">
          {own && pb.nextDue && pb.phase === "paying" ? <PayNext s={s} /> : null}
          {own && pb.phase === "redeemable" ? (
            <div className="rounded-xs bg-ink p-6 text-bg">
              <p className="font-display text-h3">Ready when you are</p>
              <p className="mt-2 text-sm text-bg/75">
                Choose any jewellery, and pick {e.planName} at checkout.{" "}
                {e.terms.kind === "value" && !pb.benefitForfeited
                  ? `Making charges are waived on jewellery worth up to ${formatINR(pb.cash)}.`
                  : `Your ${g(pb.mg)} pays at that day's rate.`}
              </p>
              <p className="num mt-2 text-sm text-bg/75">Redeem by {fmt(pb.redeemUntil)}.</p>
              <Link href="/jewellery" className="btn mt-5 w-full bg-bg text-ink hover:bg-champagne">
                Choose your jewellery
              </Link>
            </div>
          ) : null}
          {own && pb.phase === "maturing" ? (
            <Notice>
              All instalments are in. {e.planName} matures on {fmt(pb.maturityDate)}
              {weight
                ? ", when we add month 11"
                : e.terms.kind === "flexi"
                  ? ", when your balance becomes gold at that day's rate"
                  : ""}
              .
            </Notice>
          ) : null}
          {own ? <CloseEarly s={s} /> : null}
        </aside>
      </div>
    </div>
  );
}

function Figure({ k, v, sub, accent }: { k: string; v: string; sub: string; accent?: boolean }) {
  return (
    <div className="bg-bg p-5">
      <dt className="text-sm text-muted">{k}</dt>
      <dd className="num mt-1 text-[2rem] leading-tight font-medium tracking-[-0.015em]">
        <span className={accent ? "text-accent-text" : undefined}>{v}</span>
      </dd>
      <dd className="mt-2 text-sm text-muted">{sub}</dd>
    </div>
  );
}

function Month({ m, weight }: { m: MonthLine; weight: boolean }) {
  const paid = m.status === "paid" || m.status === "paid-late";
  return (
    <li
      className={cn(
        "rounded-xs border p-3 text-sm",
        paid
          ? "border-hairline bg-surface"
          : m.status === "due"
            ? "border-accent"
            : m.status === "missed"
              ? "border-kumkum/50"
              : "border-hairline",
      )}
    >
      <p className="flex items-center justify-between font-medium">
        <span>Month {m.month}</span>
        {paid ? <Check className="size-4 text-panna" aria-label="Paid" /> : null}
      </p>
      {paid && m.entry ? (
        <>
          <p className="num">{formatINR(m.entry.amount)}</p>
          {weight && m.entry.mg ? <p className="num text-accent-text">{g(m.entry.mg)}</p> : null}
          <p className="num text-xs text-muted">
            {fmt(m.entry.at, false)}
            {m.status === "paid-late" ? " · late" : ""}
          </p>
        </>
      ) : (
        <p
          className={cn(
            "num text-xs",
            m.status === "missed"
              ? "text-kumkum"
              : m.status === "due"
                ? "text-accent-text"
                : "text-muted",
          )}
        >
          {m.status === "missed"
            ? "Missed"
            : m.status === "due"
              ? `Due ${fmt(m.due, false)}`
              : fmt(m.due, false)}
        </p>
      )}
    </li>
  );
}

function Entry({ x, gold }: { x: LedgerEntry; gold: boolean }) {
  const label =
    x.kind === "instalment"
      ? `Instalment ${x.month}`
      : x.kind === "bonus"
        ? x.note
        : x.kind === "conversion"
          ? "Balance converted to gold"
          : x.kind === "redemption"
            ? "Redeemed against an order"
            : `Closed: ${x.reason}`;
  const amount =
    x.kind === "redemption"
      ? `− ${formatINR(x.value)}`
      : x.kind === "closure"
        ? ""
        : formatINR(x.amount);
  const conv = "rate" in x && x.rate ? x : null;
  const mg =
    x.kind === "redemption" ? (x.mg ? `− ${g(x.mg)}` : "") : conv?.mg ? `+ ${g(conv.mg)}` : "";
  return (
    <tr className="border-b border-hairline">
      <td className="py-2 pr-4 whitespace-nowrap text-muted">{fmt(x.at)}</td>
      <td className="py-2 pr-4 font-sans">
        {label}
        {x.kind === "redemption" && x.waiver ? (
          <span className="block text-xs text-muted">Making waived: {formatINR(x.waiver)}</span>
        ) : null}
      </td>
      <td className="py-2 pr-4 text-right">{amount}</td>
      {gold ? (
        <td className="py-2 pr-4 text-right text-muted">
          {conv?.rate ? formatRate(conv.rate) : ""}
        </td>
      ) : null}
      {gold ? <td className="py-2 text-right text-accent-text">{mg}</td> : null}
    </tr>
  );
}

function PayNext({ s }: { s: SchemeView }) {
  const qc = useQueryClient();
  const e = s.enrolment;
  const due = s.passbook.nextDue!;
  const fixed = e.terms.kind !== "flexi";
  const [amount, setAmount] = useState(due.amount / 100);
  const [pay, setPay] = useState<PayChoice>({ method: "upi", instrument: "success@swarna" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string }>();
  return (
    <div className="rounded-xs border border-hairline p-6">
      <p className="font-display text-h3">Instalment {due.month}</p>
      <p className="num text-sm text-muted">
        Due {fmt(due.due)} · {e.terms.graceDays} days&apos; grace
      </p>
      {fixed ? (
        <p className="num mt-4 text-h3">{formatINR(due.amount)}</p>
      ) : (
        <TextInput
          className="mt-4"
          label="This month"
          type="number"
          inputMode="numeric"
          min={e.instalment / 100}
          step={500}
          value={amount}
          onChange={(x) => setAmount(Number(x.target.value))}
          hint={`From ${formatINR(e.instalment)}, in steps of ₹500.`}
        />
      )}
      {e.terms.kind === "weight" ? (
        <p className="mt-1 text-sm text-muted">
          Becomes 22K gold at today&apos;s rate, {formatINR(s.rate)}/g.
        </p>
      ) : null}
      <div className="mt-5">
        <PaymentPicker value={pay} onChange={setPay} />
      </div>
      {msg ? (
        <Notice tone={msg.tone} className="mt-4">
          {msg.text}
        </Notice>
      ) : null}
      <button
        className="btn btn-primary mt-5 w-full"
        disabled={busy || !payReady(pay)}
        onClick={async () => {
          setBusy(true);
          setMsg(undefined);
          try {
            const v = await rpc("schemes.pay", {
              enrolmentId: e.id,
              amount: fixed ? due.amount / 100 : amount,
              pay,
            });
            qc.setQueryData(["schemes.get", { id: e.id }], v);
            void qc.invalidateQueries({ queryKey: ["schemes.mine"] });
            setMsg({ tone: "success", text: `Instalment ${due.month} received. Thank you.` });
          } catch (x) {
            setMsg({ tone: "error", text: errorText(x) });
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Working…" : `Pay ${formatINR(fixed ? due.amount : ((amount * 100) as Paise))}`}
      </button>
    </div>
  );
}

function CloseEarly({ s }: { s: SchemeView }) {
  const qc = useQueryClient();
  const [err, setErr] = useState<string>();
  const e = s.enrolment;
  const pb = s.passbook;
  if (e.status !== "active" || pb.phase !== "paying") return null;
  const can = pb.paidCount >= e.terms.earlyClosureAfter;
  return (
    <div className="px-1 text-sm text-muted">
      {can ? (
        <button
          className="link"
          onClick={async () => {
            if (
              !window.confirm(
                `Close ${e.planName} early? You can redeem what you've paid, but the plan's benefit won't apply.`,
              )
            )
              return;
            try {
              const v = await rpc("schemes.close", { id: e.id });
              qc.setQueryData(["schemes.get", { id: e.id }], v);
            } catch (x) {
              setErr(errorText(x));
            }
          }}
        >
          Close this scheme early
        </button>
      ) : (
        <p>Early closure opens after {e.terms.earlyClosureAfter} instalments.</p>
      )}
      {err ? <p className="mt-2 text-kumkum">{err}</p> : null}
    </div>
  );
}
