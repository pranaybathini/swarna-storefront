"use client";
/** Joining a scheme: sign in → your details → the plan → first instalment → passbook. */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check } from "lucide-react";
import { rpc, useRpc } from "@/api/hooks";
import { formatINR } from "@/core/domain/format";
import { maskPan } from "@/core/domain/identity";
import { addMonths, addDays } from "@/core/domain/scheme";
import type { Paise } from "@/core/domain/units";
import { KycForm } from "@/features/account/KycForm";
import { signIn, useMe } from "@/features/account/session";
import { addressLine } from "@/features/checkout/AddressForm";
import { PaymentPicker, payReady, type PayChoice } from "@/features/checkout/PaymentPicker";
import { cn } from "@/lib/cn";
import { errorText, Notice, TextInput } from "@/ui/form";
import { HOW } from "./copy";
import { MonthStrip } from "./MonthStrip";

const inr = (r: number) => formatINR((r * 100) as Paise);
const fmt = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export function Join({ planId }: { planId: string }) {
  const sp = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const plans = useRpc("schemes.plans", {});
  const plan = plans.data?.find((p) => p.id === planId);
  const { user, loading } = useMe();
  const [editKyc, setEditKyc] = useState(false);
  const [amount, setAmount] = useState(() => Number(sp.get("amount")) || 5000);
  const [tenureQ] = useState(() => Number(sp.get("tenure")) || 0);
  const [tenure, setTenure] = useState<number>();
  const [agree, setAgree] = useState(false);
  const [pay, setPay] = useState<PayChoice>({ method: "upi", instrument: "success@swarna" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (plans.isPending || loading) return <div className="min-h-[70vh]" aria-busy />;
  if (!plan)
    return (
      <div className="mx-auto max-w-xl px-4 py-24">
        <Notice tone="error">That plan isn&apos;t open for new members.</Notice>
      </div>
    );

  const t = tenure ?? (plan.tenures.includes(tenureQ) ? tenureQ : plan.tenures.at(-1)!);
  const min = plan.minInstalment / 100;
  const max = plan.maxInstalment / 100;
  const step = plan.step / 100;
  const amountOk = amount >= min && amount <= max && amount % step === 0;
  const today = new Date().toISOString().slice(0, 10);
  const maturity = addMonths(today, t);
  const kycDone = !!user?.kyc && !editKyc;
  const stage = !user ? 1 : !kycDone ? 2 : 3;

  const join = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const v = await rpc("schemes.enrol", { planId: plan.id, amount, tenure: t, pay });
      await qc.invalidateQueries();
      router.push(`/schemes/my/${v.enrolment.id}?new=1`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1100px] px-4 pt-10 pb-24 sm:px-6">
      <Link href="/schemes" className="text-sm text-muted hover:text-ink">
        ← All schemes
      </Link>
      <div className="mt-4 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14">
        <div className="min-w-0 space-y-10">
          <h1 className="font-display text-display-l">Join {plan.name}</h1>

          <Step n={1} title="Sign in" done={!!user} active={stage === 1}>
            {user ? (
              <p className="num text-muted">Signed in as +91 {user.phone}</p>
            ) : (
              <>
                <p className="text-muted">
                  Your passbook lives in your account, so start with your mobile number.
                </p>
                <button
                  className="btn btn-primary mt-4"
                  onClick={() =>
                    signIn.open(
                      `Sign in to join ${plan.name}. New here? This creates your account.`,
                    )
                  }
                >
                  Sign in with mobile
                </button>
              </>
            )}
          </Step>

          <Step n={2} title="Your details" done={kycDone} active={stage === 2}>
            {!user ? (
              <p className="text-muted">
                Name as on PAN, date of birth, PAN, address and a nominee. No Aadhaar.
              </p>
            ) : kycDone ? (
              <div className="text-sm">
                <p className="font-medium">{user.kyc!.fullName}</p>
                <p className="num text-muted">
                  PAN {maskPan(user.kyc!.pan)} · born {fmt(user.kyc!.dob)}
                </p>
                <p className="text-muted">{addressLine(user.kyc!.address)}</p>
                <p className="text-muted">
                  Nominee: {user.kyc!.nominee.name} ({user.kyc!.nominee.relation})
                </p>
                <button className="link mt-2" onClick={() => setEditKyc(true)}>
                  Change details
                </button>
              </div>
            ) : (
              <KycForm
                user={user}
                submitLabel="Save and continue"
                onSaved={(u) => (qc.setQueryData(["auth.me", {}], u), setEditKyc(false))}
              />
            )}
          </Step>

          <Step n={3} title="Your plan" done={false} active={stage === 3}>
            {stage === 3 ? (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextInput
                    label={plan.fixedInstalment ? "Every month" : "First month"}
                    type="number"
                    inputMode="numeric"
                    min={min}
                    max={max}
                    step={step}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    hint={`${inr(min)} to ${inr(max)}, in steps of ${inr(step)}.${plan.fixedInstalment ? " The same every month." : " Change it any month."}`}
                    error={
                      amountOk
                        ? undefined
                        : `Choose an amount from ${inr(min)} to ${inr(max)}, in steps of ${inr(step)}.`
                    }
                  />
                  {plan.tenures.length > 1 ? (
                    <div>
                      <p className="mb-1.5 text-sm font-medium">For</p>
                      <div className="flex flex-wrap gap-2">
                        {plan.tenures.map((x) => (
                          <button
                            key={x}
                            type="button"
                            aria-pressed={x === t}
                            onClick={() => setTenure(x)}
                            className={cn(
                              "num min-h-11 min-w-11 rounded-xs border px-3 text-sm",
                              x === t ? "border-ink bg-ink text-bg" : "border-hairline-strong",
                            )}
                          >
                            {x} mo
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
                <dl className="num grid grid-cols-2 gap-x-6 gap-y-3 rounded-xs bg-surface p-5 text-sm sm:grid-cols-4">
                  <Term k="Instalments" v={`${t} monthly`} />
                  <Term k="Due each month on" v={`the ${ordinal(Number(today.slice(8)))}`} />
                  <Term k="Grace" v={`${plan.graceDays} days`} />
                  <Term k="Matures" v={fmt(maturity)} />
                  <Term k="Redeem until" v={fmt(addDays(maturity, plan.redeemWindowDays))} />
                  <Term k="Late payments allowed" v={`${plan.maxLate}`} />
                  <Term k="Close early after" v={`${plan.earlyClosureAfter} instalments`} />
                  <Term
                    k="Benefit"
                    v={
                      plan.benefit.kind === "making-waiver"
                        ? "0% making"
                        : plan.benefit.kind === "bonus-instalment"
                          ? "Month 11 on us"
                          : "None"
                    }
                  />
                </dl>
                <p className="text-sm text-muted">{HOW[plan.kind].risk}</p>
                <label className="flex gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={agree}
                    onChange={(e) => setAgree(e.target.checked)}
                  />
                  <span>
                    I understand these terms are fixed for my enrolment, and that the scheme is
                    redeemed in jewellery, not cash.
                  </span>
                </label>
                <div>
                  <h3 className="mb-3 font-medium">First instalment</h3>
                  <PaymentPicker value={pay} onChange={setPay} />
                </div>
                {error ? <Notice tone="error">{error}</Notice> : null}
                <button
                  className="btn btn-primary w-full sm:w-auto"
                  disabled={!amountOk || !agree || !payReady(pay) || busy}
                  onClick={() => void join()}
                >
                  {busy ? "Working…" : `Pay ${inr(amount)} and join`}
                </button>
              </div>
            ) : (
              <p className="text-muted">
                Choose your monthly amount{plan.tenures.length > 1 ? " and how long" : ""}, then pay
                the first instalment.
              </p>
            )}
          </Step>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-xs border border-hairline p-6">
            <p className="micro text-muted">{plan.name}</p>
            <p className="mt-2 text-muted">{plan.tagline}</p>
            <div className="mt-5">
              <MonthStrip kind={plan.kind} months={t} />
            </div>
            <ol className="mt-5 space-y-2 text-sm">
              {HOW[plan.kind].steps.map((s, i) => (
                <li key={i} className="grid grid-cols-[1.25rem_1fr]">
                  <span className="num text-accent-text">{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}

const ordinal = (n: number) =>
  `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

function Term({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-muted">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function Step({
  n,
  title,
  done,
  active,
  children,
}: {
  n: number;
  title: string;
  done: boolean;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`js-${n}`} className={cn(!active && !done && "opacity-60")}>
      <h2
        id={`js-${n}`}
        className="mb-4 flex items-center gap-3 border-b border-hairline pb-3 text-h3"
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
