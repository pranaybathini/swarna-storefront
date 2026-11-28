/**
 * Demo world: the three scheme plans the owner described, four personas, and a believable
 * history — Pranay's schemes paid month by month at the rates of those days, and a few orders.
 * Dates are relative to "now", so the demo is always mid-story. Idempotent.
 */
import { products } from "@seed/catalog";
import type { User } from "@/core/domain/identity";
import { PURITIES } from "@/core/domain/metal";
import { financialYear, type Order } from "@/core/domain/order";
import { quote } from "@/core/domain/pricing";
import { istDate } from "@/core/domain/rates";
import {
  addDays,
  addMonths,
  convert,
  type Enrolment,
  type LedgerEntry,
  type SchemePlan,
} from "@/core/domain/scheme";
import { DEFAULT_SETTINGS } from "@/core/domain/settings";
import { rupees, type Paise } from "@/core/domain/units";
import type { MarketFeed, Repos } from "@/core/ports";

export const PLANS: SchemePlan[] = [
  {
    id: "swarna-nidhi",
    name: "Swarna Nidhi",
    tagline: "Pay for 9 months, then choose your jewellery with no making charges.",
    kind: "value",
    purity: "22K",
    benefit: { kind: "making-waiver" },
    tenures: [9],
    minInstalment: rupees(2000),
    maxInstalment: rupees(100_000),
    step: rupees(500),
    fixedInstalment: true,
    graceDays: 7,
    maxLate: 1,
    redeemWindowDays: 85,
    earlyClosureAfter: 3,
    active: true,
  },
  {
    id: "swarna-tola",
    name: "Swarna Tola",
    tagline: "10 months, each one buying gold at that day's rate. The 11th month is on us.",
    kind: "weight",
    purity: "22K",
    benefit: { kind: "bonus-instalment", count: 1 },
    tenures: [10],
    minInstalment: rupees(2000),
    maxInstalment: rupees(100_000),
    step: rupees(500),
    fixedInstalment: true,
    graceDays: 7,
    maxLate: 1,
    redeemWindowDays: 60,
    earlyClosureAfter: 3,
    active: true,
  },
  {
    id: "swarna-saral",
    name: "Swarna Saral",
    tagline: "Pay what you can each month. At the end, we tell you how much gold it buys.",
    kind: "flexi",
    purity: "22K",
    benefit: { kind: "none" },
    tenures: [6, 7, 8, 9, 10, 11],
    minInstalment: rupees(1000),
    maxInstalment: rupees(100_000),
    step: rupees(500),
    fixedInstalment: false,
    graceDays: 7,
    maxLate: 2,
    redeemWindowDays: 30,
    earlyClosureAfter: 2,
    active: true,
  },
];

const HYD = { city: "Hyderabad", state: "36" as const, pin: "500034" };

function personas(now: string): User[] {
  const base = { createdAt: now, consents: { marketing: false, reminders: true } };
  return [
    {
      ...base,
      id: "u_owner",
      phone: "9000000001",
      role: "owner",
      name: "Meenakshi Rao",
      addresses: [],
    },
    {
      ...base,
      id: "u_staff",
      phone: "9000000002",
      role: "staff",
      name: "Priya Nair",
      addresses: [],
    },
    {
      ...base,
      id: "u_manager",
      phone: "9000000003",
      role: "manager",
      name: "Arjun Mehta",
      addresses: [],
    },
    {
      ...base,
      id: "u_ananya",
      phone: "9876500001",
      role: "customer",
      name: "Ananya Iyer",
      email: "ananya@example.com",
      addresses: [
        {
          name: "Ananya Iyer",
          phone: "9876500001",
          line1: "12, 4th Cross, Indiranagar",
          city: "Bengaluru",
          state: "29",
          pin: "560038",
        },
      ],
    },
    {
      ...base,
      id: "u_ramesh",
      phone: "9876500002",
      role: "customer",
      name: "Pranay Goud",
      email: "ramesh@example.com",
      addresses: [
        {
          name: "Pranay Goud",
          phone: "9876500002",
          line1: "8-2-293, Road No. 12, Banjara Hills",
          ...HYD,
        },
      ],
      kyc: {
        fullName: "Pranay Goud",
        dob: "1974-03-14",
        email: "ramesh@example.com",
        pan: "ABHPR4821K",
        address: {
          name: "Pranay Goud",
          phone: "9876500002",
          line1: "8-2-293, Road No. 12, Banjara Hills",
          ...HYD,
        },
        nominee: { name: "Lakshmi Reddy", relation: "Spouse" },
        submittedAt: now,
      },
    },
  ];
}

export async function seedDemo(repos: Repos, market: MarketFeed, now: Date): Promise<void> {
  for (const p of PLANS)
    if (!(await repos.schemes.plans()).some((x) => x.id === p.id)) await repos.schemes.savePlan(p);
  const iso = now.toISOString();
  for (const u of personas(iso))
    if (!(await repos.users.byPhone(u.phone))) await repos.users.save(u);
  if ((await repos.schemes.enrolments({ userId: "u_ramesh" })).length === 0)
    await seedRamesh(repos, market, now);
  if ((await repos.orders.list()).length === 0) await seedOrders(repos, market, now);
}

/** 11:00 IST on a date: when the counter opens. */
const at11 = (d: string) => new Date(`${d}T11:00:00+05:30`);

async function seedRamesh(repos: Repos, market: MarketFeed, now: Date) {
  const today = istDate(now);
  const make = (
    plan: SchemePlan,
    n: number,
    startDate: string,
    instalment: Paise,
    tenure: number,
  ): Enrolment => ({
    id: `en_demo_${plan.id}`,
    number: `SW-${plan.name
      .split(" ")
      .map((w) => w[0])
      .join("")}-${String(n).padStart(6, "0")}`,
    planId: plan.id,
    planName: plan.name,
    userId: "u_ramesh",
    terms: {
      kind: plan.kind,
      purity: plan.purity,
      benefit: plan.benefit,
      graceDays: plan.graceDays,
      maxLate: plan.maxLate,
      redeemWindowDays: plan.redeemWindowDays,
      earlyClosureAfter: plan.earlyClosureAfter,
    },
    instalment,
    tenureMonths: tenure,
    startDate,
    status: "active",
    createdAt: at11(startDate).toISOString(),
  });
  const pay = (e: Enrolment, month: number, date: string, amount: Paise): LedgerEntry => {
    const at = at11(date);
    const base = {
      id: `${e.id}:m${month}`,
      enrolmentId: e.id,
      at: at.toISOString(),
      kind: "instalment" as const,
      month,
      amount,
      ref: `upi_seed_${month}`,
    };
    if (e.terms.kind !== "weight") return base;
    const snap = market.snapshot(at);
    const rate = snap.board[e.terms.purity];
    const c = convert(amount, rate);
    return { ...base, rateSnapshotId: snap.id, rate, mg: c.mg, residual: c.residual };
  };
  const [nidhi, tola, saral] = PLANS as [SchemePlan, SchemePlan, SchemePlan];

  // Swarna Nidhi: all 9 paid; matured 5 days ago — ready to redeem at checkout.
  const n = make(nidhi, 1, addDays(addMonths(today, -9), -5), rupees(5000), 9);
  await repos.schemes.saveEnrolment(n);
  for (let k = 1; k <= 9; k++)
    await repos.schemes.append(pay(n, k, addMonths(n.startDate, k - 1), n.instalment));

  // Swarna Tola: 7 of 10 paid (the 4th three days late, inside grace); month 8 due in 3 days.
  const t = make(tola, 1, addDays(addMonths(today, -7), 3), rupees(10_000), 10);
  await repos.schemes.saveEnrolment(t);
  for (let k = 1; k <= 7; k++)
    await repos.schemes.append(
      pay(t, k, addDays(addMonths(t.startDate, k - 1), k === 4 ? 3 : 0), t.instalment),
    );

  // Swarna Saral: 6 months, two paid in different amounts; month 3 is due today.
  const s = make(saral, 1, addMonths(today, -2), rupees(1000), 6);
  await repos.schemes.saveEnrolment(s);
  await repos.schemes.append(pay(s, 1, s.startDate, rupees(3000)));
  await repos.schemes.append(pay(s, 2, addMonths(s.startDate, 1), rupees(7500)));

  for (const name of ["scheme-swarna-nidhi", "scheme-swarna-tola", "scheme-swarna-saral"])
    await repos.counters.next(name);
}

async function seedOrders(repos: Repos, market: MarketFeed, now: Date) {
  const picks: [string, string, number, string, Order["status"]][] = [
    ["kamal-ruby-cocktail-ring", "u_ramesh", 41, "delivered", "delivered"],
    ["aangan-signet-ring", "guest:Vikram Shah", 27, "delivered", "delivered"],
    ["gold-coin-10g", "guest:Farah Khan", 22, "delivered", "delivered"],
    ["rope-chain-20", "guest:Lakshmi Pillai", 18, "delivered", "delivered"],
    ["rekha-stacking-band", "guest:Kabir Singh", 15, "delivered", "delivered"],
    ["moti-pearl-studs", "u_ananya", 6, "delivered", "delivered"],
    ["om-pendant", "guest:Neha Joshi", 9, "delivered", "delivered"],
    ["rekha-everyday-hoops", "u_ananya", 12, "shipped", "shipped"],
    ["utsav-temple-jhumkas", "guest:Divya Menon", 4, "shipped", "shipped"],
    ["taara-diamond-studs", "u_ananya", 2, "paid", "paid"],
    ["lakshmi-coin-5g", "u_ramesh", 1, "packed", "packed"],
    ["silver-coin-20g", "guest:Rohan Das", 0.2, "paid", "paid"],
    ["rekha-bar-necklace", "guest:Sana Qureshi", 0.1, "paid", "paid"],
  ];
  const GUEST = {
    line1: "Flat 4B, Lake View Apartments",
    city: "Mumbai",
    state: "27" as const,
    pin: "400050",
  };
  const users = new Map(personas(now.toISOString()).map((u) => [u.id, u]));
  for (const [slug, userId, daysAgo, , status] of picks) {
    const p = products.find((x) => x.slug === slug);
    const guest = userId.startsWith("guest:") ? userId.slice(6) : null;
    const u = guest
      ? {
          id: "",
          name: guest,
          phone:
            "98" +
            String(slug.length * 7919)
              .padStart(8, "0")
              .slice(0, 8),
          email: `${guest.split(" ")[0]!.toLowerCase()}@example.com`,
          addresses: [{ name: guest, phone: "9800000000", ...GUEST }],
        }
      : users.get(userId);
    if (!p || !u) continue;
    const v = p.variants[0]!;
    const at = new Date(now.getTime() - daysAgo * 86_400_000);
    const ship = u.addresses[0]!;
    const breakup = quote({
      product: p,
      variant: v,
      rates: market.snapshot(at),
      gst: DEFAULT_SETTINGS.gst,
      supply: { storeState: DEFAULT_SETTINGS.state, shipState: ship.state },
    });
    const n = await repos.counters.next("order");
    const fy = financialYear(istDate(at));
    const inv = await repos.counters.next(`invoice-${fy}`);
    const flow: Order["status"][] = ["pending_payment", "paid", "packed", "shipped", "delivered"];
    const steps = flow.slice(0, flow.indexOf(status) + 1);
    await repos.orders.save({
      id: `o_demo_${n}`,
      number: `SW-${istDate(at).slice(2, 4)}${String(n).padStart(4, "0")}`,
      ...(guest ? {} : { userId }),
      contact: { name: u.name!, phone: u.phone, email: u.email ?? "" },
      shipTo: ship,
      lines: [
        {
          productId: p.id,
          variantId: v.id,
          name: p.name,
          slug: p.slug,
          sku: v.sku,
          ...(v.huid ? { huid: v.huid } : {}),
          purity: v.purity,
          detail: PURITIES[v.purity].label,
          qty: 1,
          quoteId: `q_seed_${n}`,
          breakup,
        },
      ],
      totals: {
        total: breakup.total,
        savings: breakup.savings,
        schemeCredit: 0 as Paise,
        payable: breakup.total,
      },
      payments: [
        {
          id: `pay_demo_${n}`,
          method: "upi",
          amount: breakup.total,
          status: "succeeded",
          ref: `upi_seed_o${n}`,
          at: at.toISOString(),
        },
      ],
      status,
      timeline: steps.map((s, i) => ({
        status: s,
        at: new Date(at.getTime() + i * 26 * 3_600_000).toISOString(),
      })),
      idempotencyKey: `seed-${n}`,
      createdAt: at.toISOString(),
      invoiceNumber: `SW/${fy}/${String(inv).padStart(6, "0")}`,
    });
  }
}
