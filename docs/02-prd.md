# 02 · Product Requirements

> Status: draft v0.1 · 2026-11-27 · Builds on [01-research](./01-research.md)

## 1. Vision

An open-source, production-grade reference build of an Indian fine-jewellery store. It should be pleasant to shop and transparent about price. It is engineered so that one codebase runs on **MySQL (local and self-hosted)** or **entirely in the browser (zero-backend Vercel demo)**.

**Non-goals:** real payments or real money, digital-gold trading, try-at-home logistics, a marketplace with multiple sellers, native apps.

## 2. Personas

| Persona                                                 | Wants                                                   | Key journeys                                               |
| ------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------- |
| **Ananya**, 29, first-time buyer                        | Trust, a clear price, an easy return                    | Browse → PDP breakup → buy                                 |
| **Pranay**, 52, buys for weddings, enrolled in a scheme | Know the rate, maximise the scheme, exchange old gold   | Scheme instalments → redeem at checkout                    |
| **Meera**, 35, owns a lot of jewellery                  | Know what her jewellery is worth                        | My Collection → live valuation chart                       |
| **Store owner / staff**                                 | Set the daily rate, run offers, fulfil orders, file GST | Admin                                                      |
| **Recruiter / OSS visitor**                             | Judge engineering quality in 2 minutes                  | Demo banner → one-click "Explore as admin" → README → ADRs |

## 3. Feature list

Priority: **P0** = MVP · **P1** = v1 showcase · **P2** = stretch. Milestones are listed in §5.

### A. Catalogue & discovery

| ID  | Feature                                                                                                                                                                                         | P   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| A1  | Category, collection and occasion listing pages with faceted filters (metal, purity, price, weight, stone, gender, ready-to-ship). Filter state lives in the URL.                               | P0  |
| A2  | Sorting: popularity, price ↑↓, newest, weight                                                                                                                                                   | P0  |
| A3  | Search with typo tolerance and suggestions. In-memory index (MiniSearch) in both modes.                                                                                                         | P0  |
| A4  | Product page: gallery with zoom, variant picker (karat, colour, size), **live price breakup**, weights (gross/net/stone), HUID and hallmark, certificate, size guide, pincode delivery estimate | P0  |
| A5  | EMI preview ("from ₹x/mo")                                                                                                                                                                      | P1  |
| A6  | Compare up to 3 designs                                                                                                                                                                         | P2  |
| A7  | Ring-size finder (printable guide or a "measure a ring you own" tool)                                                                                                                           | P1  |
| A8  | AR / virtual try-on                                                                                                                                                                             | P2  |

### B. Metal rates & charts

| ID  | Feature                                                                                           | P   |
| --- | ------------------------------------------------------------------------------------------------- | --- |
| B1  | Rate ticker in the header (24K/22K/18K gold, silver, platinum) showing the change since yesterday | P0  |
| B2  | `/rates` page with interactive charts (1D/1W/1M/1Y/5Y), purity toggle and per-gram/per-10g toggle | P0  |
| B3  | **Rate alerts:** "notify me when 22K drops below ₹X". In-app in demo mode, email in server mode.  | P1  |
| B4  | "What would this piece have cost on <date>?" slider on the PDP                                    | P2  |

### C. Pricing engine _(core, shared by everything)_

| ID  | Feature                                                                                                                                | P   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | --- |
| C1  | Metal value = net weight × rate(metal, purity, at)                                                                                     | P0  |
| C2  | Making-charge strategies: per gram, % of metal value, flat, or tiered by weight                                                        | P0  |
| C3  | Stone value: fixed per stone, or carat × rate table (by quality grade)                                                                 | P0  |
| C4  | GST policy (composite 3% / itemised 3% + 5%) with CGST+SGST vs IGST by place of supply                                                 | P0  |
| C5  | Quote with expiry (default 15 min). Re-quote on checkout and show the diff.                                                            | P0  |
| C6  | Money as integer paise and weight as integer milligrams. Documented rounding. ([ADR-0002](./adr/0002-money-and-weight-as-integers.md)) | P0  |

### D. Accounts & personalisation

| ID  | Feature                                                                                                                                                                                                                               | P   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| D1  | Sign up / sign in (email + password). OTP flow simulated in the demo.                                                                                                                                                                 | P0  |
| D2  | Profile, addresses (with state, which drives GST), PAN (masked, needed for orders above ₹2 L)                                                                                                                                         | P0  |
| D3  | Wishlist, with a price-change indicator caused by rate movement                                                                                                                                                                       | P0  |
| D4  | **My Collection (vault):** purchases are added automatically, and customers can add their own pieces (photo, weight, purity, HUID, purchase price). Live valuation, gain since purchase, portfolio chart, insurance-ready PDF export. | P1  |
| D5  | Recently viewed and "similar designs" (rule-based: category + metal + price band)                                                                                                                                                     | P1  |
| D6  | Preferences: favourite metal and karat, ring size, budget. These feed the default filters and the order of recommendations.                                                                                                           | P1  |
| D7  | Occasion reminders (birthday, anniversary) that link to a gifting edit                                                                                                                                                                | P2  |
| D8  | DPDP: export my data, delete my account, consent toggles                                                                                                                                                                              | P1  |

### E. Cart & checkout

| ID  | Feature                                                                                                                                                                                                                                                               | P   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| E1  | Guest cart that merges into the user cart on login                                                                                                                                                                                                                    | P0  |
| E2  | Cart lines hold a quote (breakup + expiry). A countdown and "rates updated" banner appear on expiry.                                                                                                                                                                  | P0  |
| E3  | Checkout: address → delivery → payment → review. GST split shown. PAN gate above ₹2 L. COD blocked at ₹2 L or more.                                                                                                                                                   | P0  |
| E4  | **Mock** payment gateway behind a `PaymentGateway` port (simulates success, failure, pending and timeout). No real provider in the product. Razorpay integration is covered in [blog post 6](./blog/README.md#post-6-integrating-payments-properly-detailed-outline). | P0  |
| E5  | Pay with scheme balance, alone or combined with another method                                                                                                                                                                                                        | P1  |
| E6  | Tax invoice (PDF/HTML print view): GSTIN, HSN, breakup, HUID per line, round-off                                                                                                                                                                                      | P0  |
| E7  | Idempotent order placement (an idempotency key per checkout attempt)                                                                                                                                                                                                  | P0  |
| E8  | Old-gold exchange estimate applied as a credit                                                                                                                                                                                                                        | P2  |

### F. Orders & after-sales

| ID  | Feature                                                                     | P   |
| --- | --------------------------------------------------------------------------- | --- |
| F1  | Order history and detail with a status timeline                             | P0  |
| F2  | Cancel before dispatch. Return within 15 days (request → approve → refund). | P1  |
| F3  | Lifetime exchange/buyback value shown per owned item (component-wise %)     | P1  |

### G. Savings schemes

| ID  | Feature                                                                              | P   |
| --- | ------------------------------------------------------------------------------------ | --- |
| G1  | Browse plans (value plan and weight plan) with a calculator                          | P1  |
| G2  | Enrol, pay instalments (mock), see the schedule and passbook                         | P1  |
| G3  | Maturity → redeem at checkout. Early closure. Grace period. Missed-instalment rules. | P1  |
| G4  | Reminders before the due date                                                        | P2  |

### H. Offers & promotions

| ID  | Feature                                                                                                                                                                      | P   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| H1  | Rule engine. Conditions: category, metal, collection, min cart value, date window, user segment, first order. Actions: % off making, % off stone value, flat off, free gift. | P1  |
| H2  | Coupon codes (single-use, per-user limits) and automatic offers                                                                                                              | P1  |
| H3  | Stacking policy: best-offer-wins by default, configurable                                                                                                                    | P1  |
| H4  | PDP and cart show "You save ₹x". Strikethrough only on components that were actually discounted.                                                                             | P1  |

### I. Admin

| ID  | Feature                                                                                 | P   |
| --- | --------------------------------------------------------------------------------------- | --- |
| I1  | RBAC: owner, manager, staff. Every mutation is written to an **audit log**.             | P0  |
| I2  | Dashboard: revenue, orders, AOV, top designs, scheme liability, rate trend              | P1  |
| I3  | Catalogue CRUD: designs, variants, media, stones, making-charge template                | P0  |
| I4  | Inventory of physical pieces: weights, HUID, status (in stock, reserved, sold)          | P1  |
| I5  | **Daily rate board:** set or override rates, see the feed vs board margin, view history | P0  |
| I6  | Order management: status workflow, invoice reprint, refunds                             | P0  |
| I7  | Offers and coupons manager with a preview ("which products does this hit?")             | P1  |
| I8  | Scheme plans, enrolments and liability report                                           | P1  |
| I9  | Customers list with order and scheme summary (PII masked for staff)                     | P1  |
| I10 | GST reports: HSN-wise summary and B2C state-wise (GSTR-1 shaped) as a CSV export        | P1  |
| I11 | Settings: store GSTIN and state, GST policy, quote TTL, return window                   | P0  |

### J. Demo-mode specifics

| ID  | Feature                                                                                    | P   |
| --- | ------------------------------------------------------------------------------------------ | --- |
| J1  | A persistent banner: "Demo store, data lives in your browser" with **Reset demo data**     | P0  |
| J2  | One-click personas: _Shop as Ananya_, _Pranay (scheme member)_, _Owner (admin)_            | P0  |
| J3  | "Time travel" control that advances the clock by a month, so schemes can be shown maturing | P1  |

## 4. Non-functional requirements

| Area          | Target                                                                                                                                                     |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Performance   | Lighthouse ≥ 95 on Home/PLP/PDP (mobile). LCP < 2.0 s, CLS < 0.05, INP < 200 ms. JS budget < 200 KB gz on PLP.                                             |
| Accessibility | WCAG 2.2 AA, zero axe violations in CI, full keyboard checkout, reduced-motion support                                                                     |
| SEO           | SSG product pages, `Product`/`Offer` JSON-LD, sitemap, canonical URLs, OG images                                                                           |
| Security      | OWASP ASVS L1: zod validation at every boundary, CSP, CSRF-safe server actions, rate limiting on auth, argon2id hashing (server), no secrets in the client |
| Reliability   | Idempotent order placement, transactional stock reservation, safe re-runs of the rate cron                                                                 |
| Correctness   | The pricing engine has property-based tests. Both repository adapters pass the same contract suite.                                                        |
| i18n          | `en-IN` first (₹ with lakh/crore grouping, DD MMM YYYY). Strings externalised so Hindi can be added later.                                                 |
| Observability | Structured logs (pino), request IDs, error boundary reporting (Sentry optional), Web Vitals                                                                |
| Privacy       | DPDP-aligned, PII minimised, PAN encrypted at rest (server) or masked (demo)                                                                               |

## 5. Milestones

| M                        | Scope                                                                                                                                    | Exit criteria                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **M0 Foundations**       | Repo, tooling, CI, design tokens, core domain (money, weight, pricing, GST) + tests, ports and both adapters + contract tests, seed data | `npm run check` green. Contract tests pass on MySQL and IndexedDB.           |
| **M1 Catalogue & rates** | A1–A4, B1–B2, C1–C6, design tokens + living `/brand` route                                                                               | Browse → PDP with live breakup works in both modes                           |
| **M2 Buy**               | D1–D3, E1–E4, E6–E7, F1                                                                                                                  | Full purchase end to end. Invoice correct for intra- and inter-state orders. |
| **M3 Admin core**        | I1, I3, I5, I6, I11, J1–J2                                                                                                               | Admin changes the rate and the storefront reprices live                      |
| **M4 Personal**          | D4–D6, D8, B3, F2–F3                                                                                                                     | Vault valuation and alerts                                                   |
| **M5 Schemes & offers**  | G1–G3, H1–H4, E5, I7–I8, J3                                                                                                              | Scheme matures via time travel and is redeemed at checkout                   |
| **M6 Polish & launch**   | NFR audit, I2, I9–I10, docs, case-study write-up                                                                                         | Public Vercel demo plus v1.0.0 tag                                           |

## 6. Open questions

1. Final brand name. "Swarna" is a working name and needs a trademark search (see [brand guidelines](./05-brand-guidelines.md)).
2. Product imagery licence: CC0 photography, AI-generated renders committed to the repo, or procedural 3D (three.js) renders.

## 7. Decided

- 2026-11-27: no real payment provider in the product. Mock gateway only. Payments are covered in the blog series.
- 2026-11-27: brand guidelines and the Open Jewellery Standard (OJS) are part of the product. UI work cites OJS rule IDs.
