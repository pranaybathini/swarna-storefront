"use client";
/**
 * Savings schemes, guest side: the three plans, what each one does month by month, and a
 * calculator that answers "what would I get?" at today's rate, with the honest caveat.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, BookOpen } from "lucide-react";
import { useRpc } from "@/api/hooks";
import { formatGrams, formatINR } from "@/core/domain/format";
import type { SchemePlan } from "@/core/domain/scheme";
import type { Paise } from "@/core/domain/units";
import { signIn, useMe } from "@/features/account/session";
import { cn } from "@/lib/cn";
import { FINE_PRINT, HOW } from "./copy";
import { MonthStrip } from "./MonthStrip";

const inr = (r: number) => formatINR((r * 100) as Paise);

export function SchemesHome({ initialPlans }: { initialPlans: SchemePlan[] | undefined }) {
  const plans = useRpc("schemes.plans", {}, { initialData: initialPlans }).data ?? [];
  const { user } = useMe();
  const router = useRouter();
  const mine = useRpc("schemes.mine", {}, { enabled: !!user });
  const count = mine.data?.length ?? 0;

  return (
    <>
      <section className="jaali border-b border-hairline bg-surface">
        <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:py-20">
          <div>
            <p className="micro text-accent-text">Swarna savings schemes</p>
            <h1 className="mt-3 max-w-[16ch] font-display text-display-xl">
              A little each month, and the piece is yours.
            </h1>
            <p className="mt-5 max-w-[52ch] text-body-l text-muted">
              Three ways to save towards jewellery: one that waives making charges, one that buys
              gold month by month with a month on us, and one that lets you pay what you can.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#calculator" className="btn btn-primary">
                Work out your plan
              </a>
              {count ? (
                <Link href="/schemes/my" className="btn btn-secondary">
                  <BookOpen className="size-4" /> Your passbook{count > 1 ? "s" : ""}
                </Link>
              ) : (
                <button
                  className="btn btn-secondary"
                  onClick={() =>
                    user
                      ? router.push("/schemes/my")
                      : signIn.open(
                          "Scheme members: sign in with the mobile number you joined with.",
                        )
                  }
                >
                  <BookOpen className="size-4" /> Member sign-in
                </button>
              )}
            </div>
          </div>
          <dl className="grid content-end gap-px self-end overflow-hidden rounded-xs bg-hairline sm:grid-cols-3 lg:grid-cols-1">
            {[
              ["From ₹1,000", "a month"],
              ["9 to 11 months", "always within a year"],
              ["Gold at the day's rate", "published every morning"],
            ].map(([a, b]) => (
              <div key={a} className="bg-bg px-5 py-4">
                <dt className="font-display text-h3">{a}</dt>
                <dd className="text-sm text-muted">{b}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="plans" className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6">
        <h2 id="plans" className="sr-only">
          The plans
        </h2>
        <div className="grid gap-px overflow-hidden rounded-xs border border-hairline bg-hairline lg:grid-cols-3">
          {plans.map((p) => (
            <article key={p.id} className="flex flex-col bg-bg p-6 sm:p-8">
              <p className="micro text-muted">
                {p.kind === "value"
                  ? "Making charges waived"
                  : p.kind === "weight"
                    ? "Gold by weight"
                    : "Flexible"}
              </p>
              <h3 className="mt-2 font-display text-display-l leading-none">{p.name}</h3>
              <p className="mt-3 min-h-[3lh] text-muted">{p.tagline}</p>
              <div className="mt-6">
                <MonthStrip kind={p.kind} months={p.tenures[0]!} />
              </div>
              <ol className="mt-6 space-y-3 text-[0.9375rem]">
                {HOW[p.kind].steps.map((s, i) => (
                  <li key={i} className="grid grid-cols-[1.5rem_1fr]">
                    <span className="num text-accent-text">{i + 1}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-5 border-t border-hairline pt-4 text-sm text-muted">
                {HOW[p.kind].risk}
              </p>
              <div className="mt-auto pt-6">
                <p className="num text-sm">
                  {inr(p.minInstalment / 100)}
                  {p.fixedInstalment ? " to " + inr(p.maxInstalment / 100) : " or more"} a month ·{" "}
                  {p.tenures.length > 1 ? `${p.tenures[0]}–${p.tenures.at(-1)}` : p.tenures[0]}{" "}
                  months
                </p>
                <Link href={`/schemes/join/${p.id}`} className="btn btn-primary mt-4 w-full">
                  Join {p.name} <ArrowRight className="size-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {plans.length ? <Calculator plans={plans} /> : null}

      <section
        id="how"
        aria-labelledby="rules"
        className="mx-auto max-w-[1320px] scroll-mt-24 px-4 pb-20 sm:px-6"
      >
        <div className="grid gap-8 border-t border-hairline pt-12 lg:grid-cols-[1fr_2fr]">
          <h2 id="rules" className="font-display text-h3">
            The rules, plainly
          </h2>
          <ul className="space-y-4 text-muted">
            {FINE_PRINT.map((f) => (
              <li key={f} className="max-w-[70ch]">
                {f}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

function Calculator({ plans }: { plans: SchemePlan[] }) {
  const [planId, setPlanId] = useState(plans[1]?.id ?? plans[0]!.id);
  const plan = plans.find((p) => p.id === planId)!;
  const [amount, setAmount] = useState(5000);
  const [tenureFor, setTenureFor] = useState<Record<string, number>>({});
  const tenure = tenureFor[plan.id] ?? plan.tenures.at(-1)!;
  const min = plan.minInstalment / 100;
  const amt = Math.max(min, Math.round(amount / (plan.step / 100)) * (plan.step / 100));
  const r = useRpc(
    "schemes.calculate",
    { planId, amount: amt, tenure },
    { placeholderData: (p) => p },
  );
  const x = r.data;

  return (
    <section id="calculator" aria-labelledby="calc" className="scroll-mt-24 bg-ink text-bg">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 id="calc" className="font-display text-display-l">
            What would you get?
          </h2>
          <div role="radiogroup" aria-label="Plan" className="mt-8 flex flex-wrap gap-2">
            {plans.map((p) => (
              <button
                key={p.id}
                role="radio"
                aria-checked={p.id === planId}
                onClick={() => setPlanId(p.id)}
                className={cn(
                  "min-h-11 rounded-full border px-4 text-sm",
                  p.id === planId ? "border-bg bg-bg text-ink" : "border-bg/30 hover:border-bg",
                )}
              >
                {p.name}
              </button>
            ))}
          </div>
          <label className="mt-8 block">
            <span className="flex items-baseline justify-between">
              <span className="text-sm text-bg/70">
                {plan.fixedInstalment ? "Every month" : "A typical month"}
              </span>
              <span className="num text-[1.75rem] font-medium">{inr(amt)}</span>
            </span>
            <input
              type="range"
              min={min}
              max={50_000}
              step={plan.step / 100}
              value={Math.min(amt, 50_000)}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="mt-3 w-full accent-[var(--swarna-light)]"
            />
            <span className="num flex justify-between text-xs text-bg/60">
              <span>{inr(min)}</span>
              <span>{inr(50_000)}</span>
            </span>
          </label>
          {plan.tenures.length > 1 ? (
            <div className="mt-6">
              <p className="text-sm text-bg/70">For</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {plan.tenures.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTenureFor({ ...tenureFor, [plan.id]: t })}
                    aria-pressed={t === tenure}
                    className={cn(
                      "num min-h-11 min-w-11 rounded-xs border px-3 text-sm",
                      t === tenure ? "border-bg bg-bg text-ink" : "border-bg/30",
                    )}
                  >
                    {t} mo
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="self-end" aria-live="polite">
          {x ? (
            <>
              <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xs bg-bg/15">
                <div className="bg-ink p-5">
                  <dt className="text-sm text-bg/70">You pay</dt>
                  <dd className="num mt-1 text-[1.75rem] font-medium leading-tight">
                    {formatINR(x.youPay)}
                  </dd>
                  <dd className="num text-xs text-bg/60">
                    {tenure} × {inr(amt)}
                  </dd>
                </div>
                {plan.kind === "value" ? (
                  <div className="bg-ink p-5">
                    <dt className="text-sm text-bg/70">Making charges saved</dt>
                    <dd className="num mt-1 text-[1.75rem] font-medium leading-tight text-champagne">
                      ≈ {formatINR(x.makingSaved!)}
                    </dd>
                    <dd className="text-xs text-bg/60">on a piece worth your balance</dd>
                  </div>
                ) : (
                  <div className="bg-ink p-5">
                    <dt className="text-sm text-bg/70">Gold, at today&apos;s rate</dt>
                    <dd className="num mt-1 text-[1.75rem] font-medium leading-tight text-champagne">
                      ≈ {formatGrams(((x.mg ?? 0) + (x.bonusMg ?? 0)) as never)}
                    </dd>
                    <dd className="num text-xs text-bg/60">22K at {formatINR(x.rate)}/g</dd>
                  </div>
                )}
              </dl>
              <p className="mt-5 max-w-[56ch] text-sm text-bg/75">
                {plan.kind === "value"
                  ? `From ${fmtDate(x.maturesOn)} you can spend ${formatINR(x.youPay)} on jewellery with no making charges. Estimate assumes typical making of 14%.`
                  : plan.kind === "weight"
                    ? `Includes ${formatGrams((x.bonusMg ?? 0) as never)} for month 11, on us. Each month really buys at that day's rate, so the final grams will differ a little.`
                    : `The real figure uses the 22K rate on ${fmtDate(x.maturesOn)}, your maturity date. If gold is higher then, you get less; if lower, more.`}
              </p>
              <Link
                href={`/schemes/join/${plan.id}?amount=${amt}&tenure=${tenure}`}
                className="btn mt-6 bg-bg text-ink hover:bg-champagne"
              >
                Join {plan.name} with {inr(amt)} a month <ArrowRight className="size-4" />
              </Link>
            </>
          ) : (
            <div className="h-48 animate-pulse rounded-xs bg-bg/10" />
          )}
        </div>
      </div>
    </section>
  );
}

const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
