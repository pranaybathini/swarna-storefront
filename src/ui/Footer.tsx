import Link from "next/link";
import { Wordmark } from "./Logo";

const COLS = [
  {
    title: "Shop",
    links: [
      ["Rings", "/jewellery/rings"],
      ["Earrings", "/jewellery/earrings"],
      ["Necklaces", "/jewellery/necklaces"],
      ["Bangles", "/jewellery/bangles"],
      ["Coins", "/jewellery/coins"],
    ],
  },
  {
    title: "Collections",
    links: [
      ["Aangan", "/collections/aangan"],
      ["Rekha", "/collections/rekha"],
      ["Utsav", "/collections/utsav"],
      ["Taara", "/collections/taara"],
    ],
  },
  {
    title: "Pricing in the open",
    links: [
      ["Today's rates", "/rates"],
      ["How we price", "/#how-we-price"],
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="mt-24 border-t border-hairline bg-surface jaali">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-sm">
          <Wordmark />
          <p className="mt-4 font-display text-h3">Nothing hidden but the clasp.</p>
          <p className="mt-3 text-sm text-muted">
            Every price is computed from weight, today&apos;s rate, making charges, stones and GST, and you can always open the breakup.
          </p>
        </div>
        {COLS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="micro text-muted">{c.title}</h2>
            <ul className="mt-4 space-y-2.5">
              {c.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="hover:underline">{label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-hairline">
        <p className="mx-auto max-w-[1320px] px-4 py-5 text-xs text-muted sm:px-6">
          Swarna is a fictional store and an open-source project. Rates shown are simulated. Nothing here is tax or legal advice.
        </p>
      </div>
    </footer>
  );
}
