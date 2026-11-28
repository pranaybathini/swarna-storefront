import Link from "next/link";
import { Wordmark } from "./Logo";
import { BackToTop, Newsletter } from "./FooterClient";

const COLS: { title: string; links: [string, string][] }[] = [
  {
    title: "Discover",
    links: [
      ["Rings", "/jewellery/rings"],
      ["Earrings", "/jewellery/earrings"],
      ["Necklaces", "/jewellery/necklaces"],
      ["Bangles", "/jewellery/bangles"],
      ["Chains", "/jewellery/chains"],
      ["Bridal jewellery", "/jewellery?occasion=wedding"],
      ["New arrivals", "/jewellery?sort=newest"],
    ],
  },
  {
    title: "Customer service",
    links: [
      ["Contact us", "/help/contact"],
      ["FAQs", "/help/faqs"],
      ["Shipping", "/help/shipping"],
      ["Returns and exchanges", "/help/returns"],
      ["Track an order", "/account"],
      ["Jewellery care", "/help/care"],
    ],
  },
  {
    title: "About Swarna",
    links: [
      ["Our story", "/help/story"],
      ["Craftsmanship", "/help/craftsmanship"],
      ["Hallmarking", "/help/hallmarking"],
      ["Today's rates", "/rates"],
      ["Store information", "/help/store"],
    ],
  },
  {
    title: "Gold savings",
    links: [
      ["Explore schemes", "/schemes"],
      ["How it works", "/schemes#how"],
      ["Scheme FAQs", "/help/scheme-faqs"],
      ["Manage my scheme", "/schemes/my"],
    ],
  },
];

const LEGAL: [string, string][] = [
  ["Terms", "/help/terms"],
  ["Photo credits", "/help/photo-credits"],
  ["Privacy", "/help/privacy"],
  ["Refund policy", "/help/refunds"],
  ["Scheme terms", "/help/scheme-terms"],
];

const PAY = ["UPI", "RuPay", "Visa", "Mastercard", "Net banking"];

/** Social channels don't exist for a demo store; each one says so on the contact page. */
const SOCIAL: { name: string; d: string }[] = [
  {
    name: "Instagram",
    d: "M7 3h10a4 4 0 014 4v10a4 4 0 01-4 4H7a4 4 0 01-4-4V7a4 4 0 014-4zm5 5a4 4 0 100 8 4 4 0 000-8zm5.2-1.6a1 1 0 100 2 1 1 0 000-2z",
  },
  {
    name: "YouTube",
    d: "M21.6 7.2a2.5 2.5 0 00-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 002.4 7.2 26 26 0 002 12a26 26 0 00.4 4.8 2.5 2.5 0 001.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 001.8-1.8A26 26 0 0022 12a26 26 0 00-.4-4.8zM10 15V9l5.2 3z",
  },
  {
    name: "Pinterest",
    d: "M12 2a10 10 0 00-3.6 19.3c-.1-.8-.2-2 0-2.9l1.2-5s-.3-.6-.3-1.5c0-1.4.8-2.4 1.8-2.4.9 0 1.3.6 1.3 1.4 0 .9-.5 2.1-.8 3.3-.2 1 .5 1.8 1.5 1.8 1.8 0 3.1-1.9 3.1-4.6 0-2.4-1.7-4.1-4.2-4.1-2.9 0-4.5 2.1-4.5 4.4 0 .9.3 1.8.8 2.3l.1.4-.3 1.1c0 .2-.2.2-.4.1-1.3-.6-2-2.4-2-3.9 0-3.2 2.3-6.1 6.7-6.1 3.5 0 6.2 2.5 6.2 5.8 0 3.5-2.2 6.3-5.2 6.3-1 0-2-.5-2.3-1.1l-.6 2.4c-.2.9-.9 2-1.3 2.7A10 10 0 1012 2z",
  },
];

/**
 * The storefront's closing chapter: deep espresso, ivory type, champagne used once (the
 * newsletter's rule). One footer, in the shop layout only; the ops app has its own frame.
 */
export function Footer() {
  return (
    <footer
      className="bg-espresso text-ivory [--hairline:rgb(251_248_242/0.12)]"
      aria-labelledby="footer-title"
    >
      <h2 id="footer-title" className="sr-only">
        Site information
      </h2>
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <div className="grid gap-10 border-b border-hairline py-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:py-16">
          <div>
            <Wordmark className="text-ivory" />
            <p className="mt-6 max-w-[26ch] font-display text-[1.75rem] leading-[1.15]">
              Nothing hidden but the clasp.
            </p>
            <p className="mt-4 max-w-[44ch] text-sm leading-relaxed text-ivory/70">
              Every price is computed live from net weight, today&apos;s rate, making, stones and
              GST, and every one opens into its breakup.
            </p>
          </div>
          <Newsletter />
        </div>

        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-x-6 gap-y-10 border-b border-hairline py-12 md:grid-cols-4"
        >
          {COLS.map((c) => (
            <div key={c.title}>
              <h3 className="text-sm font-medium text-champagne">{c.title}</h3>
              <ul className="mt-4 space-y-2.5 text-[0.9375rem]">
                {c.links.map(([label, href]) => (
                  <li key={href + label}>
                    <Link
                      href={href}
                      className="text-ivory/80 transition-colors hover:text-ivory hover:underline"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="grid gap-8 border-b border-hairline py-10 text-sm md:grid-cols-3">
          <div>
            <h3 className="font-medium">Visit or write</h3>
            <p className="mt-3 text-ivory/70">
              Swarna is a fictional store, so there&apos;s no showroom or phone line.{" "}
              <Link
                href="/help/contact"
                className="underline decoration-ivory/30 hover:decoration-ivory"
              >
                How to reach the project
              </Link>
              .
            </p>
          </div>
          <div>
            <h3 className="font-medium">Follow</h3>
            <ul className="mt-3 flex gap-2" aria-label="Social channels (none yet: demo store)">
              {SOCIAL.map((s) => (
                <li key={s.name}>
                  <Link
                    href="/help/contact#social"
                    aria-label={`${s.name}: not set up for this demo store`}
                    title={`${s.name} (demo: no account)`}
                    className="grid size-10 place-items-center rounded-full border border-hairline text-ivory/80 transition-colors hover:border-ivory/50 hover:text-ivory"
                  >
                    {s.name === "Instagram" ? (
                      <svg
                        viewBox="0 0 24 24"
                        className="size-[1.1rem]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        aria-hidden
                      >
                        <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
                        <circle cx="12" cy="12" r="3.8" />
                        <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" />
                      </svg>
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        className="size-[1.1rem]"
                        fill="currentColor"
                        aria-hidden
                      >
                        <path d={s.d} fillRule="evenodd" />
                      </svg>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-medium">We accept</h3>
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Accepted payment methods">
              {PAY.map((p) => (
                <li
                  key={p}
                  className="rounded-xs border border-hairline px-2 py-1 text-xs text-ivory/80"
                >
                  {p}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-ivory/55">
              Payments in this demo run through a simulated gateway. No money moves.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4 py-6 text-xs text-ivory/60 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © 2026 Swarna, a fictional store and open-source project. Rates are simulated. Nothing
            here is tax or legal advice.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {LEGAL.map(([l, h]) => (
              <Link key={h} href={h} className="hover:text-ivory hover:underline">
                {l}
              </Link>
            ))}
            <BackToTop />
          </div>
        </div>
      </div>
    </footer>
  );
}
