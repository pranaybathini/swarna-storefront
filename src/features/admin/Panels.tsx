"use client";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Eye } from "lucide-react";
import { rpc, useRpc } from "@/api/hooks";
import { formatGrams, formatINR, formatINRWords } from "@/core/domain/format";
import { STATES } from "@/core/domain/gst";
import { PURITIES, type Purity } from "@/core/domain/metal";
import { ORDER_FLOW, type Order } from "@/core/domain/order";
import type { Paise } from "@/core/domain/units";
import { useMe } from "@/features/account/session";
import { cn } from "@/lib/cn";
import { errorText, Notice, SelectInput, TextInput } from "@/ui/form";
import { PageHead, Stat, Stats, Table } from "./Shell";

const day = (iso: string, time = false) =>
  new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    ...(time ? { hour: "numeric", minute: "2-digit" } : {}),
    timeZone: "Asia/Kolkata",
  });
const perG = (p: number) => `${formatINR(p as Paise)}/g`;
const Loading = () => <div className="h-64 animate-pulse rounded-xs bg-surface" aria-busy />;

// ── shop: overview ───────────────────────────────────────────────────────────

export function Overview() {
  const d = useRpc("admin.dashboard", {});
  const s = useRpc("admin.schemes", {});
  if (!d.data) return <Loading />;
  const x = d.data;
  return (
    <>
      <PageHead
        title="Overview"
        sub={`Last 30 days · board ${x.board.source === "board" ? "published" : "following the market"}, 22K at ${perG(x.board.gold22)}`}
      />
      <Stats>
        <Stat k="Sales" v={formatINRWords(x.month.revenue)} sub="incl. GST" />
        <Stat k="Orders" v={x.month.orders} />
        <Stat k="Average order" v={formatINR(x.month.aov)} />
        <Stat
          k="To dispatch"
          v={x.pending.dispatch}
          sub={
            <Link href="/admin/orders" className="link">
              Open orders
            </Link>
          }
          tone={x.pending.dispatch ? "warn" : undefined}
        />
      </Stats>
      {s.data ? (
        <section className="mt-10">
          <h2 className="mb-3 font-display text-h3">Schemes</h2>
          <Stats>
            <Stat
              k="Held for members"
              v={formatINRWords(s.data.liability.total)}
              sub={`${formatINR(s.data.liability.cash)} cash + ${formatGrams(s.data.liability.mg)} gold`}
            />
            <Stat k="Due this week" v={s.data.dueThisWeek} />
            <Stat
              k="Missed instalments"
              v={s.data.missed}
              tone={s.data.missed ? "warn" : undefined}
            />
            <Stat
              k="Ready to redeem"
              v={s.data.redeemable}
              tone={s.data.redeemable ? "good" : undefined}
              sub={
                <Link href="/admin/schemes" className="link">
                  Members
                </Link>
              }
            />
          </Stats>
        </section>
      ) : null}
      <section className="mt-10">
        <h2 className="mb-3 font-display text-h3">Best-selling designs</h2>
        {x.topDesigns.length ? (
          <Table
            head={["Design", { label: "Units", right: true }, { label: "Sales", right: true }]}
            min="28rem"
          >
            {x.topDesigns.map((t) => (
              <tr key={t.slug}>
                <td className="px-4 py-2.5">
                  <Link href={`/p/${t.slug}`} className="link">
                    {t.name}
                  </Link>
                </td>
                <td className="num px-4 py-2.5 text-right">{t.units}</td>
                <td className="num px-4 py-2.5 text-right">{formatINR(t.revenue)}</td>
              </tr>
            ))}
          </Table>
        ) : (
          <p className="text-muted">No sales in the last 30 days.</p>
        )}
      </section>
    </>
  );
}

// ── shop: orders ─────────────────────────────────────────────────────────────

const LABEL: Record<Order["status"], string> = {
  pending_payment: "Awaiting payment",
  payment_failed: "Payment failed",
  paid: "Paid",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  return_requested: "Return requested",
  refunded: "Refunded",
  cancelled: "Cancelled",
};
const NEXT_ACTION: Partial<
  Record<Order["status"], { to: "packed" | "shipped" | "delivered"; label: string }>
> = {
  paid: { to: "packed", label: "Mark packed" },
  packed: { to: "shipped", label: "Mark shipped" },
  shipped: { to: "delivered", label: "Mark delivered" },
};
const FILTERS = ["open", "all", "paid", "packed", "shipped", "delivered", "unpaid"] as const;

export function Orders() {
  const qc = useQueryClient();
  const q = useRpc("admin.orders", {});
  const [f, setF] = useState<(typeof FILTERS)[number]>("open");
  const [err, setErr] = useState<string>();
  if (!q.data) return <Loading />;
  const rows = q.data.filter((o) =>
    f === "all"
      ? true
      : f === "open"
        ? ["paid", "packed", "shipped"].includes(o.status)
        : f === "unpaid"
          ? o.status === "pending_payment" || o.status === "payment_failed"
          : o.status === f,
  );
  const move = async (o: Order, to: "packed" | "shipped" | "delivered" | "cancelled") => {
    if (
      to === "cancelled" &&
      !window.confirm(`Cancel ${o.number}? A paid order will need a refund.`)
    )
      return;
    setErr(undefined);
    try {
      await rpc("admin.advanceOrder", { id: o.id, to });
      await qc.invalidateQueries({ queryKey: ["admin.orders"] });
    } catch (e) {
      setErr(errorText(e));
    }
  };
  return (
    <>
      <PageHead title="Orders" sub={`${q.data.length} in all`} />
      <div role="tablist" aria-label="Filter orders" className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((x) => (
          <button
            key={x}
            role="tab"
            aria-selected={f === x}
            onClick={() => setF(x)}
            className={cn(
              "h-9 rounded-full border px-3 text-sm capitalize",
              f === x ? "border-ink bg-ink text-bg" : "border-hairline hover:border-ink",
            )}
          >
            {x}
          </button>
        ))}
      </div>
      {err ? (
        <Notice tone="error" className="mb-4">
          {err}
        </Notice>
      ) : null}
      <Table
        head={[
          "Order",
          "Placed",
          "Customer",
          "Items",
          "Ship to",
          { label: "Total", right: true },
          "Status",
          "",
        ]}
        min="60rem"
      >
        {rows.map((o) => {
          const next = NEXT_ACTION[o.status];
          return (
            <tr key={o.id} className="align-top">
              <td className="num px-4 py-3">
                <Link href={`/orders/${o.id}`} className="link">
                  {o.number}
                </Link>
                {o.totals.schemeCredit ? (
                  <span className="block text-xs text-accent-text">Scheme</span>
                ) : null}
              </td>
              <td className="num px-4 py-3 whitespace-nowrap text-muted">
                {day(o.createdAt, true)}
              </td>
              <td className="px-4 py-3">
                {o.contact.name}
                {!o.userId ? <span className="block text-xs text-muted">Guest</span> : null}
              </td>
              <td className="max-w-56 px-4 py-3">
                {o.lines.map((l) => `${l.name}${l.qty > 1 ? ` ×${l.qty}` : ""}`).join(", ")}
              </td>
              <td className="px-4 py-3 text-muted">
                {o.shipTo.city}, {STATES[o.shipTo.state]}
              </td>
              <td className="num px-4 py-3 text-right">{formatINR(o.totals.total)}</td>
              <td className="px-4 py-3 whitespace-nowrap">{LABEL[o.status]}</td>
              <td className="px-4 py-3 text-right whitespace-nowrap">
                {next ? (
                  <button
                    className="btn btn-secondary min-h-9 px-3 text-sm"
                    onClick={() => void move(o, next.to)}
                  >
                    {next.label}
                  </button>
                ) : null}
                {ORDER_FLOW[o.status].includes("cancelled") ? (
                  <button
                    className="ml-3 text-sm text-muted hover:text-kumkum"
                    onClick={() => void move(o, "cancelled")}
                  >
                    Cancel
                  </button>
                ) : null}
              </td>
            </tr>
          );
        })}
        {!rows.length ? (
          <tr>
            <td colSpan={8} className="px-4 py-8 text-center text-muted">
              Nothing here.
            </td>
          </tr>
        ) : null}
      </Table>
    </>
  );
}

// ── shop: customers ──────────────────────────────────────────────────────────

export function Customers() {
  const { user } = useMe();
  const q = useRpc("admin.customers", {});
  const [shown, setShown] = useState<Record<string, string>>({});
  const owner = user?.role === "owner";
  if (!q.data) return <Loading />;
  const reveal = async (userId: string, field: "phone" | "pan" | "email") => {
    if (
      !window.confirm(
        `Reveal this ${field.toUpperCase() === "PAN" ? "PAN" : field}? The reveal is recorded in the audit log.`,
      )
    )
      return;
    const r = await rpc("admin.reveal", { userId, field });
    setShown((s) => ({ ...s, [`${userId}:${field}`]: r.value }));
  };
  const cell = (id: string, field: "phone" | "pan" | "email", masked: string) => {
    const v = shown[`${id}:${field}`];
    return (
      <span className="num inline-flex items-center gap-1.5">
        {v ?? (masked || "—")}
        {owner && masked && !v ? (
          <button
            onClick={() => void reveal(id, field)}
            aria-label={`Reveal ${field}`}
            className="text-muted hover:text-ink"
          >
            <Eye className="size-3.5" />
          </button>
        ) : null}
      </span>
    );
  };
  return (
    <>
      <PageHead
        title="Customers"
        sub={
          owner
            ? "Personal details are masked. Revealing one is logged against your name."
            : "Personal details are masked for staff. The owner can reveal a field when needed."
        }
      />
      <Table
        head={[
          "Name",
          "Mobile",
          "Email",
          "PAN",
          "Role",
          { label: "Orders", right: true },
          { label: "Spent", right: true },
          "Schemes",
          "Since",
        ]}
        min="62rem"
      >
        {q.data.map((c) => (
          <tr key={c.id}>
            <td className="px-4 py-2.5">{c.name}</td>
            <td className="px-4 py-2.5">{cell(c.id, "phone", c.phone)}</td>
            <td className="px-4 py-2.5">{cell(c.id, "email", c.email)}</td>
            <td className="px-4 py-2.5">{cell(c.id, "pan", c.pan)}</td>
            <td className="px-4 py-2.5 capitalize text-muted">{c.role}</td>
            <td className="num px-4 py-2.5 text-right">{c.orders}</td>
            <td className="num px-4 py-2.5 text-right">{c.spent ? formatINR(c.spent) : "—"}</td>
            <td className="num px-4 py-2.5">
              {c.schemes || "—"}
              {c.kyc ? <span className="ml-2 text-xs text-panna">KYC</span> : null}
            </td>
            <td className="num px-4 py-2.5 text-muted">{day(c.createdAt)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

// ── shop: rate board ─────────────────────────────────────────────────────────

const SHOWN: Purity[] = ["24K", "22K", "18K", "14K", "S999", "S925", "PT950"];

export function Rates() {
  const qc = useQueryClient();
  const q = useRpc("rates.current", {});
  const [v, setV] = useState<{ gold: string; silver: string; platinum: string } | null>(null);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string }>();
  if (!q.data) return <Loading />;
  const { current, feed } = q.data;
  const form = v ?? {
    gold: String(Math.round(feed.board["24K"] / 100)),
    silver: String(Math.round(feed.board.S999 / 100)),
    platinum: String(Math.round(feed.board.PT950 / 100)),
  };
  return (
    <>
      <PageHead
        title="Rate board"
        sub={`Customers see the board published today; without one, prices follow the market feed. Now: ${current.source === "board" ? `board published ${day(current.at, true)}` : "market feed"}.`}
      />
      <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
        <Table
          head={[
            "Purity",
            { label: "Market feed", right: true },
            { label: "Live price", right: true },
          ]}
          min="26rem"
        >
          {SHOWN.map((p) => (
            <tr key={p}>
              <td className="px-4 py-2.5">{PURITIES[p].label}</td>
              <td className="num px-4 py-2.5 text-right text-muted">{perG(feed.board[p])}</td>
              <td className="num px-4 py-2.5 text-right">{perG(current.board[p])}</td>
            </tr>
          ))}
        </Table>
        <form
          className="space-y-4 rounded-xs border border-hairline p-6"
          onSubmit={async (e) => {
            e.preventDefault();
            setMsg(undefined);
            try {
              await rpc("admin.publishBoard", {
                gold: Number(form.gold),
                silver: Number(form.silver),
                platinum: Number(form.platinum),
              });
              await qc.invalidateQueries();
              setV(null);
              setMsg({
                tone: "success",
                text: "Published. Every price in the store now uses this board.",
              });
            } catch (x) {
              setMsg({ tone: "error", text: errorText(x) });
            }
          }}
        >
          <h2 className="font-display text-h3">Publish today&apos;s board</h2>
          <p className="text-sm text-muted">
            Enter the reference rates per gram. Other purities follow by fineness.
          </p>
          <TextInput
            label="Gold 24K (999), ₹/g"
            inputMode="decimal"
            value={form.gold}
            onChange={(e) => setV({ ...form, gold: e.target.value })}
          />
          <TextInput
            label="Silver 999, ₹/g"
            inputMode="decimal"
            value={form.silver}
            onChange={(e) => setV({ ...form, silver: e.target.value })}
          />
          <TextInput
            label="Platinum 950, ₹/g"
            inputMode="decimal"
            value={form.platinum}
            onChange={(e) => setV({ ...form, platinum: e.target.value })}
          />
          {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
          <button type="submit" className="btn btn-primary w-full">
            Publish board
          </button>
          <p className="text-xs text-muted">
            Held quotes keep their price. A figure more than 10% from the market is refused as a
            likely typo.
          </p>
        </form>
      </div>
    </>
  );
}

// ── schemes ──────────────────────────────────────────────────────────────────

const PHASES = ["all", "paying", "maturing", "redeemable", "redeemed", "expired"] as const;

export function SchemesAdmin() {
  const q = useRpc("admin.schemes", {});
  const [f, setF] = useState<(typeof PHASES)[number]>("all");
  if (!q.data) return <Loading />;
  const s = q.data;
  const rows = s.members.filter((m) => f === "all" || m.phase === f);
  return (
    <>
      <PageHead
        title="Members & collections"
        sub={`22K at ${perG(s.rate.value)} · gold held is valued at today's rate`}
      />
      <Stats cols={6}>
        <Stat k="Held for members" v={formatINRWords(s.liability.total)} />
        <Stat k="In cash" v={formatINR(s.liability.cash)} />
        <Stat k="In gold" v={formatGrams(s.liability.mg)} sub={formatINR(s.liability.mgValue)} />
        <Stat k="Due this week" v={s.dueThisWeek} />
        <Stat k="Maturing in 30 days" v={s.maturing30} />
        <Stat k="Missed" v={s.missed} tone={s.missed ? "warn" : undefined} />
      </Stats>
      {s.liability.byPlan.length ? (
        <p className="num mt-4 text-sm text-muted">
          {s.liability.byPlan
            .map(
              (b) =>
                `${b.planName}: ${formatINR(b.total)} across ${b.members} member${b.members === 1 ? "" : "s"}`,
            )
            .join(" · ")}
        </p>
      ) : null}
      <div role="tablist" aria-label="Filter members" className="mt-8 mb-4 flex flex-wrap gap-2">
        {PHASES.map((x) => (
          <button
            key={x}
            role="tab"
            aria-selected={f === x}
            onClick={() => setF(x)}
            className={cn(
              "h-9 rounded-full border px-3 text-sm capitalize",
              f === x ? "border-ink bg-ink text-bg" : "border-hairline hover:border-ink",
            )}
          >
            {x}
          </button>
        ))}
      </div>
      <Table
        head={[
          "Passbook",
          "Member",
          "Plan",
          { label: "Monthly", right: true },
          "Paid",
          "Next due",
          { label: "Held", right: true },
          { label: "Worth today", right: true },
          "Matures",
          "Status",
        ]}
        min="66rem"
      >
        {rows.map((m) => (
          <tr key={m.enrolmentId}>
            <td className="num px-4 py-2.5">
              <Link href={`/schemes/my/${m.enrolmentId}`} className="link">
                {m.number}
              </Link>
            </td>
            <td className="px-4 py-2.5">
              {m.member}
              <span className="num block text-xs text-muted">{m.phone}</span>
            </td>
            <td className="px-4 py-2.5">{m.planName}</td>
            <td className="num px-4 py-2.5 text-right">{formatINR(m.instalment)}</td>
            <td className="num px-4 py-2.5">
              {m.paid}
              {m.missed ? <span className="ml-1 text-kumkum">· {m.missed} missed</span> : null}
            </td>
            <td className="num px-4 py-2.5">{m.nextDue ? day(m.nextDue) : "—"}</td>
            <td className="num px-4 py-2.5 text-right">
              {m.mg ? formatGrams(m.mg) : formatINR(m.cash)}
            </td>
            <td className="num px-4 py-2.5 text-right">{formatINR(m.value)}</td>
            <td className="num px-4 py-2.5 text-muted">{day(m.maturityDate)}</td>
            <td className="px-4 py-2.5 capitalize">{m.phase}</td>
          </tr>
        ))}
        {!rows.length ? (
          <tr>
            <td colSpan={10} className="px-4 py-8 text-center text-muted">
              No members here.
            </td>
          </tr>
        ) : null}
      </Table>
    </>
  );
}

export function Plans() {
  const qc = useQueryClient();
  const { user } = useMe();
  const q = useRpc("admin.schemes", {});
  const [editing, setEditing] = useState<string>();
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string }>();
  const owner = user?.role === "owner";
  if (!q.data) return <Loading />;
  return (
    <>
      <PageHead
        title="Plans"
        sub="Changes apply to new members only. Existing members keep the terms they joined on."
      />
      {msg ? (
        <Notice tone={msg.tone} className="mb-4">
          {msg.text}
        </Notice>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-3">
        {q.data.plans.map((p) => (
          <article key={p.id} className="rounded-xs border border-hairline p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-h3">{p.name}</h2>
                <p className="text-sm capitalize text-muted">
                  {p.kind} plan · {PURITIES[p.purity].label}
                </p>
              </div>
              <span
                className={cn(
                  "rounded-full border px-2 py-0.5 text-xs",
                  p.active ? "border-panna text-panna" : "border-hairline-strong text-muted",
                )}
              >
                {p.active ? "Open" : "Paused"}
              </span>
            </div>
            {editing === p.id ? (
              <form
                className="mt-4 space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  const num = (k: string) => Number(fd.get(k));
                  try {
                    await rpc("admin.savePlan", {
                      ...p,
                      tagline: String(fd.get("tagline")),
                      minInstalment: num("min") * 100,
                      maxInstalment: num("max") * 100,
                      graceDays: num("grace"),
                      maxLate: num("late"),
                      redeemWindowDays: num("window"),
                      active: fd.get("active") === "on",
                    });
                    await qc.invalidateQueries();
                    setEditing(undefined);
                    setMsg({ tone: "success", text: `${p.name} saved.` });
                  } catch (x) {
                    setMsg({ tone: "error", text: errorText(x) });
                  }
                }}
              >
                <TextInput name="tagline" label="Tagline" defaultValue={p.tagline} />
                <div className="grid grid-cols-2 gap-3">
                  <TextInput
                    name="min"
                    label="Min ₹/month"
                    type="number"
                    defaultValue={p.minInstalment / 100}
                  />
                  <TextInput
                    name="max"
                    label="Max ₹/month"
                    type="number"
                    defaultValue={p.maxInstalment / 100}
                  />
                  <TextInput
                    name="grace"
                    label="Grace days"
                    type="number"
                    defaultValue={p.graceDays}
                  />
                  <TextInput
                    name="late"
                    label="Late allowed"
                    type="number"
                    defaultValue={p.maxLate}
                  />
                  <TextInput
                    name="window"
                    label="Redeem window, days"
                    type="number"
                    defaultValue={p.redeemWindowDays}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="active" defaultChecked={p.active} /> Open to new
                  members
                </label>
                <div className="flex gap-2">
                  <button type="submit" className="btn btn-primary">
                    Save
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setEditing(undefined)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <p className="mt-3 text-sm">{p.tagline}</p>
                <dl className="num mt-4 grid grid-cols-2 gap-2 text-sm">
                  <dt className="text-muted">Months</dt>
                  <dd>{p.tenures.join(", ")}</dd>
                  <dt className="text-muted">Per month</dt>
                  <dd>
                    {formatINR(p.minInstalment)}–{formatINR(p.maxInstalment)}
                  </dd>
                  <dt className="text-muted">Benefit</dt>
                  <dd>
                    {p.benefit.kind === "making-waiver"
                      ? "Making waived"
                      : p.benefit.kind === "bonus-instalment"
                        ? `${p.benefit.count} instalment on us`
                        : p.benefit.kind === "bonus-percent"
                          ? `${p.benefit.rate / 100}% bonus`
                          : "None"}
                  </dd>
                  <dt className="text-muted">Grace / late</dt>
                  <dd>
                    {p.graceDays} days / {p.maxLate}
                  </dd>
                  <dt className="text-muted">Redeem within</dt>
                  <dd>{p.redeemWindowDays} days</dd>
                  <dt className="text-muted">Members</dt>
                  <dd>{(q.data?.members ?? []).filter((m) => m.planName === p.name).length}</dd>
                </dl>
                {owner ? (
                  <button className="link mt-4 text-sm" onClick={() => setEditing(p.id)}>
                    Edit plan
                  </button>
                ) : (
                  <p className="mt-4 text-xs text-muted">Only the owner can change plans.</p>
                )}
              </>
            )}
          </article>
        ))}
      </div>
    </>
  );
}

// ── store ────────────────────────────────────────────────────────────────────

export function Audit() {
  const q = useRpc("admin.audit", {});
  const users = useRpc("admin.customers", {});
  if (q.isError) return <Notice tone="error">{errorText(q.error)}</Notice>;
  if (!q.data) return <Loading />;
  const who = new Map((users.data ?? []).map((u) => [u.id, u.name]));
  return (
    <>
      <PageHead
        title="Audit log"
        sub="Every reveal of personal data, rate publication, order move and settings change. Append-only."
      />
      <Table head={["When", "Who", "Action", "Subject", "Detail"]} min="44rem">
        {q.data.map((a) => (
          <tr key={a.id}>
            <td className="num px-4 py-2.5 whitespace-nowrap text-muted">{day(a.at, true)}</td>
            <td className="px-4 py-2.5">{who.get(a.actorId) ?? a.actorId}</td>
            <td className="px-4 py-2.5 font-mono text-xs">{a.action}</td>
            <td className="num px-4 py-2.5">{who.get(a.subject) ?? a.subject}</td>
            <td className="px-4 py-2.5 text-muted">{a.detail ?? ""}</td>
          </tr>
        ))}
        {!q.data.length ? (
          <tr>
            <td colSpan={5} className="px-4 py-8 text-center text-muted">
              Nothing recorded yet.
            </td>
          </tr>
        ) : null}
      </Table>
    </>
  );
}

export function Settings() {
  const qc = useQueryClient();
  const { user } = useMe();
  const q = useRpc("settings.get", {});
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string }>();
  const owner = user?.role === "owner";
  if (!q.data) return <Loading />;
  const s = q.data;
  const travel = async (days: number) => {
    try {
      const r = await rpc("demo.timeTravel", { days });
      await qc.invalidateQueries();
      setMsg({
        tone: "success",
        text: r.clockOffsetDays ? `The store's date is now ${day(r.today)}.` : "Back to today.",
      });
    } catch (x) {
      setMsg({ tone: "error", text: errorText(x) });
    }
  };
  return (
    <>
      <PageHead title="Settings" />
      {msg ? (
        <Notice tone={msg.tone} className="mb-6">
          {msg.text}
        </Notice>
      ) : null}
      <div className="grid gap-8 lg:grid-cols-2">
        <form
          className="space-y-4 rounded-xs border border-hairline p-6"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            try {
              await rpc("admin.settings", {
                quoteTtlMinutes: Number(fd.get("ttl")),
                returnWindowDays: Number(fd.get("returns")),
                gstPolicy: fd.get("gst") as "composite" | "itemised",
              });
              await qc.invalidateQueries();
              setMsg({ tone: "success", text: "Settings saved." });
            } catch (x) {
              setMsg({ tone: "error", text: errorText(x) });
            }
          }}
        >
          <h2 className="font-display text-h3">Store</h2>
          <fieldset disabled={!owner} className="space-y-4">
            <TextInput
              name="ttl"
              label="Price hold, minutes"
              type="number"
              min={5}
              max={120}
              defaultValue={s.quoteTtlMinutes}
              hint="How long a quoted price is honoured at checkout."
            />
            <TextInput
              name="returns"
              label="Return window, days"
              type="number"
              min={0}
              max={60}
              defaultValue={s.returnWindowDays}
            />
            <SelectInput
              name="gst"
              label="GST treatment"
              defaultValue={s.gst.policy}
              hint="Composite: 3% on the whole piece (HSN 7113). Itemised: 3% on goods, 5% on making (job work)."
            >
              <option value="composite">Composite, 3%</option>
              <option value="itemised">Itemised, 3% + 5% on making</option>
            </SelectInput>
            <p className="num text-sm text-muted">
              GSTIN {s.gstin} · {s.city}, {STATES[s.state]} · PAN required from{" "}
              {formatINR(s.panThreshold)}
            </p>
          </fieldset>
          {owner ? (
            <button type="submit" className="btn btn-primary">
              Save
            </button>
          ) : (
            <p className="text-sm text-muted">Only the owner can change store settings.</p>
          )}
        </form>

        <section className="space-y-4 rounded-xs border border-dashed border-accent p-6">
          <h2 className="font-display text-h3">Demo clock</h2>
          <p className="text-sm text-muted">
            Move the store&apos;s date forward to watch schemes fall due, mature and become
            redeemable. Payments, accruals and rates all follow it.{" "}
            {s.clockOffsetDays ? (
              <>
                Currently{" "}
                <span className="num font-medium text-ink">+{s.clockOffsetDays} days</span>.
              </>
            ) : (
              "Currently today."
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {[1, 7, 30, 90].map((d) => (
              <button key={d} className="btn btn-secondary" onClick={() => void travel(d)}>
                +{d} day{d > 1 ? "s" : ""}
              </button>
            ))}
            <button
              className="btn btn-secondary"
              disabled={!s.clockOffsetDays}
              onClick={() => void travel(0)}
            >
              Back to today
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
