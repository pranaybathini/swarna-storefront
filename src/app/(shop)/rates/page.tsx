import type { Metadata } from "next";
import { RatesBoard } from "@/features/rates/RatesBoard";
import { serverCall } from "@/server/data";

export const metadata: Metadata = {
  title: "Today's rates",
  description: "Today's gold, silver and platinum board rates per gram, and how they have moved.",
};

export default async function RatesPage() {
  const r = await serverCall("rates.current", {});
  return (
    <div className="mx-auto max-w-[1100px] px-4 pt-10 sm:px-6">
      <h1 className="font-display text-display-l">Today&apos;s rates</h1>
      <p className="mt-3 max-w-[60ch] text-body-l text-muted">
        Every Swarna price starts from these numbers. Rates are per gram of metal, before making
        charges, stones and GST.
      </p>
      <RatesBoard initial={r.ok ? r.value : undefined} />
      <section
        aria-labelledby="how"
        className="mt-20 grid gap-10 border-t border-hairline pt-10 md:grid-cols-2"
      >
        <div>
          <h2 id="how" className="font-display text-h3">
            How the board rate is set
          </h2>
          <p className="mt-3 text-muted">
            Each morning a jeweller sets a board rate from the market price of 24K gold, fine silver
            and platinum. Lower purities follow by fineness: 22K is 916 parts in 1,000, so it costs
            916/999 of the 24K rate, rounded to the rupee.
          </p>
        </div>
        <div>
          <h2 className="font-display text-h3">About these numbers</h2>
          <p className="mt-3 text-muted">
            This is a demo store. Today&apos;s rate comes from the day&apos;s international spot
            price (open currency-api data) in rupees, plus India&apos;s import duty (15% on gold,
            since May 2026). The history behind it is simulated and scaled to meet today&apos;s
            price, so the charts show the shape of a market, not its real past. They are not
            investment advice, and nothing on this page suggests when to buy.
          </p>
        </div>
      </section>
    </div>
  );
}
