# Swarna

**An open-source Indian fine-jewellery store, built to show how a jeweller's website can price honestly.**

[![CI](https://github.com/pranaybathini/swarna-storefront/actions/workflows/ci.yml/badge.svg)](https://github.com/pranaybathini/swarna-storefront/actions/workflows/ci.yml) [![CodeQL](https://github.com/pranaybathini/swarna-storefront/actions/workflows/codeql.yml/badge.svg)](https://github.com/pranaybathini/swarna-storefront/actions/workflows/codeql.yml) · **[Live demo →](https://swarna-storefront.pranaybathini.workers.dev)**

Swarna is a fictional store and a reference build. Every price is `weight × today's metal rate + making charges + stones + hallmarking + GST`, and the full breakup is always one click away. It runs with zero backend in your browser, or against MySQL.

> Built by [Pranay Bathini](https://github.com/pranaybathini) as a showcase project. Swarna is not a real business: no real payments are taken, no real customer data is stored, and nothing here is tax or legal advice.

---

## What's in it

|                            |                                                                                                                                                                                                                                                                                          |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Transparent pricing**    | Live board rate for 24K/22K/18K gold, silver and platinum. Metal, making, stones, hallmark and GST shown line by line, and on the homepage a ring comes apart into those lines as you scroll.                                                                                            |
| **Live gold rates**        | Fetched from the browser on every visit (open [currency-api](https://github.com/fawazahmed0/exchange-api) dataset, no key), converted to an Indian board rate with India's 15% gold import duty. One feed prices everything on the site. Falls back to a labelled simulation if offline. |
| **3D jewellery**           | Procedural three.js pieces: drag to rotate, zoom, and tap white dots to learn what each part of a piece is. Stock photographs are used where a close match exists.                                                                                                                       |
| **Catalogue**              | 36 designs across rings, earrings, necklaces, chains, bangles, mangalsutra, coins and more, with Women, Men and Collections views, faceted filters and fast fuzzy search.                                                                                                                |
| **Gold savings schemes**   | _Swarna Tola_ (weight-based) and _Swarna Nidhi_ (value-based): instalments, a passbook with gold-price and accumulation charts, and what the balance buys at today's rate.                                                                                                               |
| **India-correct checkout** | CGST + SGST vs IGST, PAN gate above ₹2 lakh, cash-limit guard, price quotes that expire, GST tax invoice.                                                                                                                                                                                |
| **Accounts and admin**     | Sign-in with roles and KYC, wishlist, orders, plus an admin site for the rate board, catalogue, inventory (HUID), orders, schemes, reports and an audit log.                                                                                                                             |
| **Accessible by default**  | Reduced-motion layouts, keyboard paths for every 3D interaction, contrast-tested colour tokens.                                                                                                                                                                                          |

## Quick start

Requires Node 22+.

```sh
git clone https://github.com/pranaybathini/swarna-storefront.git
cd swarna-storefront
cp .env.example .env.local
npm install
npm run dev          # http://localhost:3200, browser mode (data in IndexedDB)
```

Set `NEXT_PUBLIC_SITE_URL` to your deployed origin so share cards (Open Graph and Twitter) point at the right image URLs.

Use the **Demo store** control in the header to switch persona (shopper, staff, owner) or reset the demo data.

### Deploy to Vercel (free)

Browser mode needs no database, so the Hobby plan is enough:

1. Import the repo at [vercel.com/new](https://vercel.com/new). The Next.js preset is detected.
2. No environment variables are needed: data mode defaults to `browser`, and share cards use Vercel's production domain. Set `NEXT_PUBLIC_SITE_URL` only for a custom domain.
3. Deploy. Every visitor gets their own demo data in IndexedDB; nothing is shared between visitors.

### Full stack with MySQL

```sh
npm run db:up        # MySQL 8 in Docker
npm run db:migrate
npm run db:seed
npm run dev:mysql
```

## A price, worked out

A 22K ring of 6.200 g at an illustrative ₹10,602/g (the site uses today's live rate):

```
Metal       6.200 g × ₹10,602/g          ₹65,732
Making      14% of metal value            ₹9,203
Stones      ruby 1.20 ct                  ₹8,500
Hallmark    BIS + HUID                       ₹45
GST         3% on the taxable total (CGST + SGST, or IGST out of state)
```

The same engine prices the catalogue, the bag, the invoice and the homepage animation, so they can never disagree. Amounts are integer paise end to end.

## Try these

- **`/`** — the homepage story: scroll through the house, the collection, the craft, the price and the savings plan. Drag the stage to turn the pieces.
- **`/jewellery`, `/women`, `/men`, `/collections`** — browse and filter.
- **Any product page** — price story, full breakup, and the 3D inspector with white-dot part notes.
- **`/rates`** — live board rates and history.
- **`/schemes`** — join a gold savings scheme, pay an instalment, then open the passbook.
- **Admin** — switch to the owner persona in the demo control, then open `/admin`.

## How it works

One codebase, two data modes, chosen by `NEXT_PUBLIC_DATA_MODE`:

| Mode      | Backend                                                          | Use                             |
| --------- | ---------------------------------------------------------------- | ------------------------------- |
| `browser` | None. Procedures run in the visitor's browser against IndexedDB. | Free static-style demo (Vercel) |
| `mysql`   | Next.js server + MySQL 8 behind an RPC endpoint                  | Local full stack, self-hosting  |

The domain core (`src/core`) is framework-free and talks to the world through ports (repositories, market feed, payments, notifications). Both modes implement the same ports, and a shared contract suite keeps them honest. Read the [architecture](docs/architecture.md) and the [decision records](docs/adr/).

Key rules: money is integer paise and weights are integer milligrams ([ADR-0002](docs/adr/0002-money-and-weight-as-integers.md)); quotes carry an expiry ([ADR-0003](docs/adr/0003-price-quotes-with-expiry.md)); GST is configurable policy, not hard-coded ([ADR-0004](docs/adr/0004-configurable-gst-policy.md)).

**Stack:** Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, three.js with react-three-fiber, TanStack Query, Dexie, Drizzle ORM, MySQL 8, Zod, Vitest, Playwright.

## Project layout

```
src/core        domain, use-cases and ports (no React, no Next, no database)
src/adapters    memory, IndexedDB and MySQL repositories, market feeds, mock payments
src/api         typed RPC facade, browser transport and HTTP transport
src/features    UI by feature: catalog, product, viewer (3D), home, schemes, admin, search
src/app         Next.js routes, share images and icons
seed            the fictional catalogue (designs, stones, making rules)
tests           unit, contract, property-based and brand-contrast tests
docs            research, PRD, architecture, ADRs, brand guidelines
```

## Scripts

| Command                              | What it does                                                       |
| ------------------------------------ | ------------------------------------------------------------------ |
| `npm run dev`                        | Dev server, browser mode                                           |
| `npm run check`                      | Lint, typecheck, tests, production build (what CI runs)            |
| `npm test`                           | Unit and contract tests (MySQL contract suite needs Docker)        |
| `npm run smoke`                      | Playwright walk through 16 user flows against a running dev server |
| `npm run render:thumbs`              | Regenerate product thumbnails from the 3D recipes                  |
| `node scripts/make-brand-assets.mjs` | Regenerate the favicon, touch icon and social share image          |

## Security

- HttpOnly, SameSite=Lax session cookie; JSON-only POST RPC with a request-size cap; every input validated with Zod.
- Baseline security headers on all responses (`frame-ancestors 'none'`, `nosniff`, HSTS, referrer and permissions policies).
- Secrets live in `.env.local`, which is git-ignored. `.env.example` has placeholders only.
- CI runs with read-only permissions, and Dependabot keeps dependencies current.

Found a vulnerability? Please report it privately, see [SECURITY.md](SECURITY.md).

## Project docs

[Architecture](docs/architecture.md) · [Decision records](docs/adr/) · [Brand guidelines and the Open Jewellery Standard](docs/brand-guidelines.md) · [Contributing](CONTRIBUTING.md) · [Photo licences](CREDITS.md)

## License

[MIT](LICENSE) © Pranay Bathini

## Support

If this project helped you, you can [support my work](https://pranaybathini.com/support).
