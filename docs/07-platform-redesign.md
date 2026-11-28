# 07 · Platform redesign: assessment and plan

Written 2026-11-28, before the redesign. This document records what was found, what is being changed, and why. Section 4 lists the milestones. Each milestone is implemented and verified in the browser before the next one starts.

## 1. Audit: what exists

**Core (strong).**

- A pure pricing engine works in integer paise, with GST splits and round-off (`core/domain/pricing.ts`).
- Quotes are held, and checkout is idempotent.
- The scheme ledger and passbook are append-only.
- OTP identity is in place, with KYC.
- One typed RPC map runs on two runtimes: IndexedDB in the browser and MySQL on the server.
- 113 tests.

The engine is the right foundation for a "Price Studio". It is pure, so the browser can run exactly the code the server charges with.

**Storefront (good, but narrow).**

- Home is a scroll story that takes the price apart.
- Listings have URL facets.
- The product page has a 3D viewer and a live breakup.
- There is a rates page with charts.
- Checkout and invoice are complete.

**Schemes (functional, but they look like the store).** Plans, a calculator, a KYC-gated join flow and a passbook all exist. Visually they are the storefront with a different headline. Nothing says "this is your money".

**Admin (thin).**

- It covers orders, masked customers, a rate board form, a schemes overview, plan editing, audit and settings.
- It has no product management, inventory, payments or reports.
- The rate board has no impact preview and no scheduling.
- There are two roles: staff and owner.

## 2. Gaps against the brief, ranked by impact

1. **No product management.** Journey 5 (staff creating a product) is impossible.
2. **Rate publishing is blind.** There is no preview of affected prices, no effective date and no history view (Journey 4).
3. **Plan creation is missing.** Plans can only be edited; there is no create flow, no customer-facing preview and no activation step (Journey 6).
4. **Price transparency is read-only.** The breakup explains a price, but the buyer cannot explore it: change purity or size, or test "what if gold moves". This is the core differentiator and should be interactive (the **Price Studio**).
5. **The three experiences share one look.** The schemes area should read like a financial product, and the ops area like a precise tool, not a storefront with a sidebar.
6. **Commerce basics are missing.** There is no wishlist, recently viewed, comparison, returns or exchange request, scheme receipts, or payment history.
7. **There is only one role tier.** The brief asks for Admin, Store manager and Sales staff, with different permissions.
8. **A console error.** Duplicate `ViewTransition` names appear when one product shows in two home rails.
9. **The demo banner takes three lines on a phone,** pushing the product below the fold.
10. **The product page repeats its price twice above the fold on desktop,** and its facts (weights, stones, certification) sit below the scroll story.

## 3. Direction

One brand, three registers. They share the tokens, the wordmark, the integer engine and the voice. Each register changes density, type lead, accent and shape.

|           | **Atelier** (store)           | **Savings** (schemes)                      | **Counter** (ops)                      |
| --------- | ----------------------------- | ------------------------------------------ | -------------------------------------- |
| Job       | Discover and trust a piece    | Know where your money is                   | Do the day's work fast                 |
| Type lead | Bodoni Moda display, generous | Instrument Sans, large tabular figures     | Instrument Sans 13–14px, mono for IDs  |
| Accent    | Champagne gold, used rarely   | Neelam (deep indigo): ledgers and progress | Kajal ink; gold only for the live rate |
| Density   | Editorial, image-led          | Structured: balances, timelines            | Dense tables, 36px rows                |
| Surface   | Ivory and sandal              | Paper white, ruled like a passbook         | Neutral greige, graphite sidebar       |

**Opinions this plan takes:**

- **The Price Studio is the hero feature,** not decoration. The same engine powers the buyer's breakdown, the staff editor's live preview and the rate-impact table. One function, three surfaces.
- **No faked photography.** Product imagery stays procedural 3D. "Multiple angles" come from the real model, through camera presets (front, side, top, macro), not stock images. Staff can upload their own images.
- **Nothing in a scheme is a return.** Copy never implies interest or growth. Simulated terms are always labelled.
- **Ops keeps one navigation, grouped by job:** Sell, Stock, Money, Store.

## 4. Milestones

1. **Core.** Roles and permissions; product images and admin product use-cases; inventory; rate-impact preview and scheduled boards; plan creation; returns; payments and reports read models. Tests for each.
2. **Counter (ops).** A new shell and identity; products with an editor and live price; inventory; rates with impact and schedule; plan builder with preview; payments; reports.
3. **Atelier (store).** Price Studio on the product page; product facts above the fold; camera views; wishlist, recently viewed and compare; returns from the order page; a lighter demo bar.
4. **Savings.** Its own register; plan comparison; dashboard; receipts; payment history; failed-payment recovery; browsing pieces eligible for redemption.
5. **Critique loop.** Playwright at 1440 and 390 wide; rank the ten weakest points; fix; repeat.
