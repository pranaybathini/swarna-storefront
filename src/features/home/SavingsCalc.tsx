"use client";
/**
 * The homepage contribution calculator, in the savings register. It asks the same
 * `schemes.calculate` the join flow uses, so the estimate here is the estimate there.
 */
import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { useRpc } from "@/api/hooks";
import { formatGrams, formatINR } from "@/core/domain/format";
import type { SchemePlan } from "@/core/domain/scheme";
import type { Milligrams, Paise } from "@/core/domain/units";
import { cn } from "@/lib/cn";

const inr = (r: number) => formatINR((r * 100) as Paise);
const month = (d: string) => new Date(`${d}T00:00:00+05:30`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

export function SavingsCalc({ plans }: { plans: SchemePlan[] }) {
  const [planId, setPlanId] = useState(plans.find((p) => p.kind === "weight")?.id ?? plans[0]!.id);
  const plan = plans.find((p) => p.id === planId) ?? plans[0]!;
  const [amount, setAmount] = useState(5000);
  const stepR = plan.step / 100;
  const min = plan.minInstalment / 100;
  const max = Math.min(plan.maxInstalment / 100, 50_000);
  const amt = Math.min(max, Math.max(min, Math.round(amount / stepR) * stepR));
  const tenure = plan.tenures.at(-1)!;
  const r = useRpc("schemes.calculate", { planId: plan.id, amount: amt, tenure }, { placeholderData: (p) => p });
  const x = r.data;
  const months = Array.from({ length: tenure }, (_, i) => i);

  return (
    <div className="rounded-[4px] border border-hairline bg-bg p-6 shadow-soft sm:p-8">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-lg font-semibold">Contribution calculator</h3>
        <span className="text-xs text-muted">Estimate · simulated rates</span>
      </div>
      <div role="radiogroup" aria-label="Plan" className="mt-5 grid grid-cols-3 gap-1 rounded-[4px] bg-surface p-1">
        {plans.map((p) => (
          <button
            key={p.id}
            role="radio"
            aria-checked={p.id === plan.id}
            onClick={() => setPlanId(p.id)}
            className={cn("min-h-10 rounded-[3px] px-2 text-sm transition-colors", p.id === plan.id ? "bg-bg font-medium shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-muted hover:text-ink")}
          >
            {p.name.replace("Swarna ", "")}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">{plan.tagline}</p>

      <label className="mt-7 block">
        <span className="flex items-baseline justify-between">
          <span className="text-sm text-muted">{plan.fixedInstalment ? "Every month" : "A typical month"}</span>
          <span className="num text-[2rem] leading-none font-semibold tracking-[-0.02em]">{inr(amt)}</span>
        </span>
        <input type="range" min={min} max={max} step={stepR} value={amt} onChange={(e) => setAmount(Number(e.target.value))} aria-valuetext={`${inr(amt)} a month`} className="mt-4 w-full accent-[var(--accent)]" />
        <span className="num mt-1 flex justify-between text-xs text-muted"><span>{inr(min)}</span><span>{inr(max)}</span></span>
      </label>

      {/* The passbook, drawn: one cell per month, the store's month in indigo. */}
      <div className="mt-7" aria-hidden>
        <div className="flex gap-1">
          {months.map((m) => (
            <span key={m} className="h-8 flex-1 rounded-[2px] bg-[var(--ledger)] ring-1 ring-accent/15 ring-inset" />
          ))}
          {plan.benefit.kind === "bonus-instalment" ? <span className="h-8 flex-1 rounded-[2px] bg-accent" /> : null}
        </div>
        <div className="num mt-1.5 flex justify-between text-[0.6875rem] text-muted">
          <span>Month 1</span>
          <span>{plan.benefit.kind === "bonus-instalment" ? `Month ${tenure + 1}, on the store` : `Month ${tenure}`}</span>
        </div>
      </div>

      <dl className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-hairline bg-hairline" aria-live="polite">
        <div className="bg-bg p-4">
          <dt className="text-sm text-muted">You pay in {tenure} months</dt>
          <dd className="num mt-1 text-xl font-semibold">{x ? formatINR(x.youPay) : "—"}</dd>
        </div>
        <div className="bg-bg p-4">
          {plan.kind === "value" ? (
            <>
              <dt className="text-sm text-muted">Making waived, about</dt>
              <dd className="num mt-1 text-xl font-semibold text-accent">{x?.makingSaved !== undefined ? formatINR(x.makingSaved) : "—"}</dd>
            </>
          ) : (
            <>
              <dt className="text-sm text-muted">Gold, at today&apos;s rate</dt>
              <dd className="num mt-1 text-xl font-semibold text-accent">{x ? `≈ ${formatGrams(((x.mg ?? 0) + (x.bonusMg ?? 0)) as Milligrams)}` : "—"}</dd>
            </>
          )}
        </div>
      </dl>
      <p className="mt-4 text-sm text-muted">
        {x
          ? plan.kind === "value"
            ? `From ${month(x.maturesOn)}, spend your balance on any piece with no making charges. Estimate assumes typical making of 14%.`
            : plan.kind === "weight"
              ? "Each month buys gold at that day's rate, so the final grams will differ from this estimate."
              : `Converted at the rate on your maturity date in ${month(x.maturesOn)}. If gold is higher then, you get less; if lower, more.`
          : " "}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={`/schemes/join/${plan.id}?amount=${amt}&tenure=${tenure}`} className="btn bg-accent text-white hover:bg-accent/90">
          Join {plan.name} <ArrowRight className="size-4" />
        </Link>
        <Link href="/schemes" className="btn btn-secondary">Compare all plans</Link>
      </div>
    </div>
  );
}
