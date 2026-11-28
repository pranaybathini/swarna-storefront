import { primaryVariant } from "@/core/domain/catalog";
import { formatBp, formatCarats, formatINR } from "@/core/domain/format";
import type { CentiCarats } from "@/core/domain/units";
import { formatRate } from "@/core/domain/format";
import { PURITIES } from "@/core/domain/metal";
import type { Milligrams, Paise } from "@/core/domain/units";
import { Exhibition, type ExhibitionData } from "@/features/home/exhibition/Exhibition";
import {
  Bestsellers,
  Campaigns,
  Categories,
  Closing,
  NewArrivals,
  Voices,
} from "@/features/home/sections";
import { sourceLabel, timeIST } from "@/features/rates/labels";
import { serverCall } from "@/server/data";

const SAMPLE = "kamal-ruby-cocktail-ring";

async function sample() {
  const r = await serverCall("catalog.product", { slug: SAMPLE });
  if (!r.ok) return undefined;
  const p = r.value.product;
  const v = primaryVariant(p);
  const q = await serverCall("pricing.quote", { productId: p.id, variantId: v.id, qty: 1 });
  if (!q.ok) return undefined;
  const m = p.making;
  const makingLabel =
    m.kind === "percent"
      ? `${formatBp(m.rate)} of the gold value`
      : m.kind === "perGram"
        ? "per gram of metal"
        : m.kind === "flat"
          ? "flat, per piece"
          : "by weight tier";
  const stone = v.stones[0];
  return {
    name: p.name,
    slug: p.slug,
    netWeight: v.netWeight,
    purity: v.purity,
    makingLabel,
    ...(stone
      ? {
          stoneLabel: `${stone.count} ${stone.kind}, ${formatCarats(v.stones.reduce((s, x) => s + x.weight, 0) as CentiCarats)}`,
        }
      : {}),
    breakup: q.value.breakup,
    product: { making: p.making, stones: v.stones },
  };
}

const PIECES = {
  choker: "utsav-kundan-choker",
  halo: "taara-halo-ring",
  jhumka: "utsav-temple-jhumkas",
  kada: "utsav-carved-kada",
  pendant: "panna-teardrop-pendant",
  ruby: "kamal-ruby-cocktail-ring",
} as const;
const COIN = "lakshmi-coin-5g";
const INSTALMENT = 500_000 as Paise; // ₹5,000 a month, the illustration the brief is written around

export default async function Home() {
  const [
    rates,
    all,
    newest,
    popular,
    everyday,
    bridal,
    festive,
    contemporary,
    diamond,
    plans,
    worked,
    choker,
    cats,
  ] = await Promise.all([
    serverCall("rates.current", {}),
    serverCall("catalog.list", { pageSize: 48 }),
    serverCall("catalog.list", { sort: "newest", pageSize: 8 }),
    serverCall("catalog.list", { sort: "popular", pageSize: 6 }),
    serverCall("catalog.list", { occasion: ["daily"], sort: "popular", pageSize: 3 }),
    serverCall("catalog.list", { occasion: ["wedding"], sort: "popular", pageSize: 4 }),
    serverCall("catalog.list", { occasion: ["festive"], sort: "popular", pageSize: 4 }),
    serverCall("catalog.list", { collection: "rekha", sort: "popular", pageSize: 4 }),
    serverCall("catalog.list", { stone: ["diamond"], sort: "popular", pageSize: 3 }),
    serverCall("schemes.plans", {}),
    sample(),
    serverCall("catalog.product", { slug: PIECES.choker }),
    serverCall("catalog.taxonomy", {}),
  ]);
  const items = (r: typeof all) => (r.ok ? r.value.items : []);
  const catalog = items(all);
  const counts: Record<string, number> = {};
  const categories = (cats.ok ? cats.value.categories : [])
    .map((c) => {
      const count = catalog.filter((x) => x.categoryId === c.id).length;
      counts[c.slug] = count;
      return { slug: c.slug, title: c.title, count };
    })
    .filter((c) => c.count > 0);
  const popularIds = new Set(items(popular).map((c) => c.id));
  const festiveItems = items(festive).filter((c) => !popularIds.has(c.id));

  const piece = (slug: string) => {
    const c = catalog.find((x) => x.slug === slug) ?? catalog[0]!;
    return {
      recipe: c.model,
      purity: c.purity,
      ...(c.colour ? { colour: c.colour } : {}),
      name: c.name,
      note: c.tagline,
      price: formatINR(c.price),
      slug: c.slug,
    };
  };
  const plan = (plans.ok ? plans.value : [])
    .filter((p) => p.active)
    .sort((a, b) => (a.kind === "weight" ? -1 : b.kind === "weight" ? 1 : 0))[0];
  const board = rates.ok ? rates.value.current : undefined;
  const months = plan ? Math.max(...plan.tenures) : 0;
  const bonus = plan?.benefit.kind === "bonus-instalment" ? plan.benefit.count : 0;
  const instalment = plan
    ? (Math.min(plan.maxInstalment, Math.max(plan.minInstalment, INSTALMENT)) as Paise)
    : INSTALMENT;
  const saved = instalment * (months + bonus);
  const reward = catalog
    .filter((c) => c.price <= saved * 1.15)
    .sort((a, b) => Math.abs(a.price - saved) - Math.abs(b.price - saved))[0];
  const pieces = {
    ...Object.fromEntries(Object.entries(PIECES).map(([k, slug]) => [k, piece(slug)])),
    reward: piece(reward?.slug ?? PIECES.kada),
  } as ExhibitionData["pieces"];
  const ch = choker.ok ? choker.value.product : undefined;
  const chV = ch ? primaryVariant(ch) : undefined;

  const data: ExhibitionData = {
    designs: all.ok ? all.value.total : catalog.length,
    rateLine: board
      ? `22K today ${formatRate(board.board["22K"])} · ${timeIST(board.at)} IST · ${sourceLabel(board.source)}`
      : undefined,
    pieces,
    coin: piece(COIN),
    categories,
    craft: {
      name: ch?.name ?? "Utsav kundan choker",
      slug: PIECES.choker,
      story: ch?.story ?? "",
      netWeight: (chV?.netWeight ?? 0) as Milligrams,
      purityLabel: PURITIES[chV?.purity ?? "22K"].label,
    },
    price:
      worked && worked.product
        ? {
            name: worked.name,
            slug: worked.slug,
            breakup: worked.breakup,
            making: worked.product.making,
            stones: worked.product.stones,
            purity: worked.purity,
          }
        : undefined,
    plan:
      plan && board
        ? {
            id: plan.id,
            name: plan.name,
            months,
            bonus,
            instalment,
            rate: board.board[plan.purity],
            purityLabel: plan.purity,
          }
        : undefined,
    reward: reward ? { name: reward.name, slug: reward.slug, price: reward.price } : undefined,
  };

  return (
    <>
      <Exhibition data={data} />
      <div id="shop" className="scroll-mt-16">
        <Categories counts={counts} />
        <NewArrivals items={items(newest)} />
        <Bestsellers items={items(popular)} />
        <Campaigns
          everyday={items(everyday)}
          bridal={items(bridal)}
          festive={festiveItems.length >= 2 ? festiveItems : items(festive)}
          contemporary={items(contemporary)}
          diamond={items(diamond)}
        />
        <Voices />
        <Closing />
      </div>
    </>
  );
}
