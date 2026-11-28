"use client";
/** The customer's own space: orders, schemes, details, addresses and their data (DPDP rights). */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { rpc, useRpc } from "@/api/hooks";
import { formatINR } from "@/core/domain/format";
import { maskPan } from "@/core/domain/identity";
import type { Order } from "@/core/domain/order";
import {
  AddressForm,
  addressComplete,
  addressLine,
  EMPTY_ADDRESS,
} from "@/features/checkout/AddressForm";
import { cn } from "@/lib/cn";
import { errorText, Notice } from "@/ui/form";
import { KycForm } from "./KycForm";
import { signIn, useMe, useSessionActions } from "./session";

const STATUS: Record<Order["status"], string> = {
  pending_payment: "Awaiting payment",
  payment_failed: "Payment failed",
  paid: "Confirmed",
  return_requested: "Return requested",
  refunded: "Refunded",
  packed: "Packed",
  shipped: "On its way",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function Account() {
  const { user, loading } = useMe();
  const { signOut } = useSessionActions();
  const router = useRouter();
  const qc = useQueryClient();
  const orders = useRpc("orders.mine", {}, { enabled: !!user });
  const schemes = useRpc("schemes.mine", {}, { enabled: !!user });
  const [editKyc, setEditKyc] = useState(false);
  const [addr, setAddr] = useState<typeof EMPTY_ADDRESS | null>(null);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string }>();

  if (loading) return <div className="min-h-[60vh]" />;
  if (!user)
    return (
      <div className="mx-auto max-w-lg px-4 py-24">
        <h1 className="font-display text-display-l">Your account</h1>
        <p className="mt-3 text-muted">
          Sign in to see your orders, invoices and scheme passbooks.
        </p>
        <button className="btn btn-primary mt-6" onClick={() => signIn.open()}>
          Sign in with mobile
        </button>
      </div>
    );

  const name = user.kyc?.fullName ?? user.name;
  return (
    <div className="mx-auto max-w-[1000px] px-4 pt-10 pb-24 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-display-l">
            {name ? `Namaste, ${name.split(" ")[0]}` : "Your account"}
          </h1>
          <p className="num mt-1 text-muted">+91 {user.phone}</p>
        </div>
        <button
          className="btn btn-secondary"
          onClick={async () => (await signOut(), router.push("/"))}
        >
          Sign out
        </button>
      </header>

      {msg ? (
        <Notice tone={msg.tone} className="mt-6">
          {msg.text}
        </Notice>
      ) : null}

      <Block title="Orders">
        {orders.data?.length ? (
          <ul className="divide-y divide-hairline border-y border-hairline">
            {orders.data.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/orders/${o.id}`}
                  className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 py-4 hover:bg-surface sm:grid-cols-[8rem_1fr_auto_auto] sm:items-baseline sm:px-2"
                >
                  <span className="num text-sm text-muted">{o.number}</span>
                  <span className="min-w-0 truncate">{o.lines.map((l) => l.name).join(", ")}</span>
                  <span
                    className={cn(
                      "text-sm",
                      o.status === "payment_failed" ? "text-kumkum" : "text-muted",
                    )}
                  >
                    {STATUS[o.status]} · {fmt(o.createdAt)}
                  </span>
                  <span className="num text-right">{formatINR(o.totals.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">{orders.isPending ? "Loading…" : "No orders yet."}</p>
        )}
      </Block>

      <Block
        title="Savings schemes"
        action={
          <Link href="/schemes" className="link text-sm">
            See the plans
          </Link>
        }
      >
        {schemes.data?.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {schemes.data.map((s) => (
              <li key={s.enrolment.id}>
                <Link
                  href={`/schemes/my/${s.enrolment.id}`}
                  className="block rounded-xs border border-hairline p-4 hover:border-ink"
                >
                  <span className="font-medium">{s.enrolment.planName}</span>{" "}
                  <span className="num text-sm text-muted">{s.enrolment.number}</span>
                  <span className="num block text-sm text-muted">
                    {s.passbook.paidCount} of {s.enrolment.tenureMonths} paid · worth{" "}
                    {formatINR(s.valueToday)} today
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">
            You haven&apos;t joined a scheme. From ₹1,000 a month, towards jewellery you choose
            later.
          </p>
        )}
      </Block>

      <Block
        title="Your details"
        action={
          user.kyc && !editKyc ? (
            <button className="link text-sm" onClick={() => setEditKyc(true)}>
              Edit
            </button>
          ) : null
        }
      >
        {user.kyc && !editKyc ? (
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <Item k="Name" v={user.kyc.fullName} />
            <Item k="Date of birth" v={fmt(user.kyc.dob)} />
            <Item k="Email" v={user.kyc.email} />
            <Item k="PAN" v={maskPan(user.kyc.pan)} />
            <Item k="Address" v={addressLine(user.kyc.address)} />
            <Item k="Nominee" v={`${user.kyc.nominee.name} (${user.kyc.nominee.relation})`} />
          </dl>
        ) : editKyc || !user.kyc ? (
          <>
            {!user.kyc ? (
              <p className="mb-6 text-muted">
                Only needed to join a savings scheme, or for purchases of ₹2 lakh or more.
              </p>
            ) : null}
            <KycForm
              user={user}
              onSaved={(u) => (
                qc.setQueryData(["auth.me", {}], u),
                setEditKyc(false),
                setMsg({ tone: "success", text: "Details saved." })
              )}
            />
          </>
        ) : null}
      </Block>

      <Block
        title="Delivery addresses"
        action={
          !addr ? (
            <button
              className="link text-sm"
              onClick={() => setAddr({ ...EMPTY_ADDRESS, name: name ?? "", phone: user.phone })}
            >
              Add an address
            </button>
          ) : null
        }
      >
        {user.addresses.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {user.addresses.map((a, i) => (
              <li key={i} className="rounded-xs border border-hairline p-4 text-sm">
                <p className="font-medium">
                  {a.name} <span className="num font-normal text-muted">{a.phone}</span>
                </p>
                <p className="text-muted">{addressLine(a)}</p>
              </li>
            ))}
          </ul>
        ) : !addr ? (
          <p className="text-muted">
            None saved yet. Addresses you use at checkout can be saved here.
          </p>
        ) : null}
        {addr ? (
          <form
            className="mt-6"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                qc.setQueryData(["auth.me", {}], await rpc("account.address", addr));
                setAddr(null);
              } catch (x) {
                setMsg({ tone: "error", text: errorText(x) });
              }
            }}
          >
            <AddressForm value={addr} onChange={setAddr} idPrefix="acct" />
            <div className="mt-4 flex gap-3">
              <button type="submit" className="btn btn-primary" disabled={!addressComplete(addr)}>
                Save address
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setAddr(null)}>
                Cancel
              </button>
            </div>
          </form>
        ) : null}
      </Block>

      <Block title="Your data">
        <p className="max-w-[60ch] text-muted">
          Download everything we hold about you, or delete your account. Deleting is refused while a
          scheme still holds your money or an order is still open, so nothing you&apos;re owed is
          lost.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            className="btn btn-secondary"
            onClick={async () => {
              const data = await rpc("account.export", {});
              const url = URL.createObjectURL(
                new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
              );
              const a = Object.assign(document.createElement("a"), {
                href: url,
                download: "swarna-my-data.json",
              });
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            Download my data
          </button>
          <button
            className="btn btn-secondary text-kumkum"
            onClick={async () => {
              if (
                !window.confirm(
                  "Delete your account? Your orders stay on record for tax purposes, without your contact details.",
                )
              )
                return;
              try {
                await rpc("account.delete", {});
                qc.clear();
                router.push("/");
              } catch (x) {
                setMsg({ tone: "error", text: errorText(x) });
              }
            }}
          >
            Delete my account
          </button>
        </div>
      </Block>
    </div>
  );
}

function Block({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-12">
      <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-hairline pb-3">
        <h2 className="font-display text-h3">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-muted">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}
