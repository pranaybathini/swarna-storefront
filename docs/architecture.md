# 03 · Architecture

> Status: draft v0.1 · 2026-11-27

## 1. Constraint that shapes everything

The same app must run in two **data modes**:

| Mode      | Where it runs                  | Persistence                                     | Used for                                    |
| --------- | ------------------------------ | ----------------------------------------------- | ------------------------------------------- |
| `mysql`   | Next.js server (Node)          | MySQL 8 in Docker (local), or any managed MySQL | Local dev, self-hosting, integration tests  |
| `browser` | Entirely in the user's browser | IndexedDB (Dexie), seeded on first visit        | Zero-backend Vercel demo, offline e2e tests |

Two separate apps would drift apart, and so would scattered `if (demo)` checks. We use **ports and adapters** instead ([ADR-0001](./adr/0001-dual-runtime-data-layer.md)):

```
┌──────────────────────────── UI (React 19 / Next.js App Router) ───────────────────────────┐
│  pages · components · TanStack Query hooks  ──►  `api` facade (typed, same interface)     │
└───────────────────────────────┬───────────────────────────────┬────────────────────────────┘
                     mysql mode │                               │ browser mode
                 HttpApiClient  ▼                               ▼  LocalApiClient
        Route handlers / Server Actions                (calls use-cases in-process)
                                │                               │
                    ┌───────────┴───────────── core ────────────┴───────────┐
                    │  use-cases (placeOrder, enrolScheme, quoteCart …)     │
                    │  domain (pricing, gst, offers, schemes) — PURE, no IO │
                    │  ports: Repos · RateProvider · Clock · PaymentGateway │
                    │         IdGen · Notifier · AuthSession                │
                    └───────────┬───────────────────────────────┬───────────┘
                                ▼                               ▼
                  adapters/mysql (Drizzle)            adapters/browser (Dexie)
```

- `core/` imports nothing from Next, React, Drizzle or Dexie. An ESLint `boundaries` rule enforces this.
- The mode is chosen at **build time** (`NEXT_PUBLIC_DATA_MODE`), so the unused adapter is tree-shaken out. The browser bundle never contains `mysql2`.
- **Repository contract tests:** a single test suite runs against both adapters (MySQL via Testcontainers, IndexedDB via `fake-indexeddb`). This shows the abstraction actually holds.

### Why not run SQLite-WASM in the browser for both?

It is tempting (one SQL schema), but it adds a ~1 MB WASM payload to the demo, forces a SQL dialect onto IndexedDB-shaped data, and still needs a separate MySQL schema. Typed repositories give the same guarantee at no runtime cost. (Considered and rejected in ADR-0001.)

## 2. Tech stack

| Concern            | Choice                                                                                           | Why                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| Framework          | **Next.js 16 (App Router), React 19, TypeScript strict**                                         | RSC + SSG for catalogue SEO, Vercel-native            |
| Styling            | **Tailwind CSS v4** + CSS-variable design tokens, **shadcn/ui** (Radix primitives)               | Accessible primitives, code we own                    |
| Motion             | **motion** (`motion/react`), respects `prefers-reduced-motion`                                   |                                                       |
| Data fetching      | **TanStack Query** over the `api` facade                                                         | Same caching and invalidation semantics in both modes |
| Forms & validation | **react-hook-form + zod**. Zod schemas are shared between client, server and core.               | One source of truth at every boundary                 |
| ORM / DB           | **Drizzle ORM + mysql2**, **drizzle-kit** migrations                                             | Typed SQL, lightweight, explicit migrations           |
| Browser DB         | **Dexie** (IndexedDB)                                                                            | Indexed queries, transactions, live queries           |
| Auth               | **Better Auth** (mysql mode) / local session adapter (browser mode) behind an `AuthSession` port |                                                       |
| Charts             | **lightweight-charts** (rates, Apache-2.0) + **Recharts** (admin dashboards)                     | Financial-grade candles/areas, small                  |
| Search             | **MiniSearch** (in-memory, both modes)                                                           | Catalogue is small. No Elasticsearch needed.          |
| PDF                | Print-optimised HTML invoice + `@react-pdf/renderer` (P1)                                        |                                                       |
| Testing            | **Vitest**, **fast-check**, **Testing Library**, **Playwright**, **axe-core**, Testcontainers    |                                                       |
| Quality            | ESLint (flat) + `eslint-plugin-boundaries`, Prettier, `tsc --noEmit`, knip (dead code)           |                                                       |
| CI/CD              | GitHub Actions → Vercel preview per PR (browser mode). Lighthouse CI.                            |                                                       |
| Local infra        | `docker compose`: MySQL 8.4 + Adminer + Mailpit (captures alert emails)                          |                                                       |
| Package manager    | npm (workspaces not needed. Single app with enforced folder boundaries.)                         |                                                       |

## 3. Source layout

```
swarna/
├─ src/
│  ├─ app/                    # Next.js routes: (shop) · (account) · admin · api
│  ├─ ui/                     # design system: tokens, primitives, patterns
│  ├─ features/               # vertical slices: catalog, rates, cart, checkout,
│  │                          #   account, vault, schemes, offers, admin/*
│  │                          #   each = components + hooks + api calls
│  ├─ core/                   # ★ framework-free
│  │  ├─ domain/              # money, weight, pricing, gst, offers, schemes (pure)
│  │  ├─ use-cases/           # orchestrate domain + ports
│  │  ├─ ports/               # interfaces
│  │  └─ schemas/             # zod DTOs
│  ├─ adapters/
│  │  ├─ mysql/               # drizzle schema, repos, migrations
│  │  ├─ browser/             # dexie db, repos, seeding
│  │  ├─ rates/               # seed · live · manual providers
│  │  └─ payments/            # mock (razorpay lives on blog/razorpay branch)
│  ├─ api/                    # facade: http-client.ts · local-client.ts · index.ts
│  └─ lib/                    # logger, env (zod-validated), utils
├─ seed/                      # catalogue JSON, rate history CSV, personas
├─ tests/                     # contract/, e2e/, fixtures/
├─ docker-compose.yml
└─ docs/                      # this folder + adr/
```

## 4. Domain model (abridged)

```
Category 1─* Product(design) 1─* Variant(karat, colour, size) 1─* InventoryItem(piece: grossMg, netMg, huid, status)
Product *─* Collection        Product 1─* StoneComponent(type, count, carat, grade, valuePaise|rateRef)
Product ─ MakingChargeRule(kind: perGram|percent|flat|tiered, value)
MetalRate(metal, purity, paisePerGram, effectiveAt, source: feed|board)
User 1─* Address · 1─1 Cart 1─* CartLine(variantId, pieceId?, quote{breakup, expiresAt})
User 1─* Order 1─* OrderLine(frozen breakup) · Order 1─* Payment · Order 1─1 Invoice
Offer(conditions[], actions[], window, stacking) 1─* Coupon · OfferRedemption
SchemePlan(type: value|weight, months, bonusRule) 1─* Enrolment 1─* Instalment
User 1─* VaultItem(source: purchase|manual, metal, purity, netMg, huid?, boughtAtPaise)
User 1─* RateAlert · Notification · AuditLog(actor, action, entity, diff, at)
```

## 5. Pricing engine (worked example)

All values are integers: paise and milligrams. Pure function `quote(input, rates, policy, offers, clock) → Breakup`.

22K ring, net 4.250 g (4 250 mg), board rate **₹11 500/g** _(illustrative)_, making 12% of metal, stones ₹3 000, offer "20% off making", intra-state:

| Line              | Calc             | ₹             |
| ----------------- | ---------------- | ------------- |
| Metal             | 4.250 × 11 500   | 48 875.00     |
| Making            | 12% × 48 875     | 5 865.00      |
| Stones            | fixed            | 3 000.00      |
| Offer             | −20% × making    | −1 173.00     |
| **Taxable value** |                  | **56 567.00** |
| CGST 1.5%         | round½↑(848.505) | 848.51        |
| SGST 1.5%         | round½↑(848.505) | 848.51        |
| Round off         |                  | −0.02         |
| **Total**         |                  | **58 264.00** |

Each tax component is rounded separately, so CGST + SGST (₹1 697.02) is not the same as 3% of the taxable value (₹1 697.01). This is exactly the kind of edge case that unit and property tests pin down.

**Invariants tested with fast-check:**

- total ≥ 0
- components sum to the total before round-off
- `|roundOff| < ₹1`
- the discount never exceeds the component it targets
- IGST equals CGST + SGST within 1 paisa
- the quote is deterministic for the same inputs and clock

## 6. Key flows

- **Quote lock:** add to cart → `quoteLine` stores the breakup plus `expiresAt` → the cart page shows a countdown → after expiry, `requoteCart` returns the diff → the user accepts → checkout. `placeOrder` always re-quotes server-side (or in-core in the browser) and **rejects** if the price drifted from what the user accepted.
- **Place order (one transaction):** validate → re-quote → reserve pieces (`status: reserved`, optimistic version check) → create the order and its frozen lines → payment intent → on success, mark sold, emit an invoice, add vault items, record offer redemptions → audit. An idempotency key prevents double orders on retry.
- **Rates:**
  - mysql mode: a cron route (Vercel Cron or a node-cron script locally) pulls the feed → stores `feed` rates → the admin publishes `board` rates.
  - browser mode: the Seed provider replays the bundled history and generates a seeded random walk for "today". The admin board works the same way.
- **Rate alerts:** evaluated after each rate publish (server) or on app focus/interval (browser) → `Notifier` port (in-app or Mailpit email).

## 7. Security model

- Admin routes are protected in middleware (mysql) and in use-cases (both). **Authorisation lives in the use-cases, not the UI**, so browser mode follows the same rules.
- All inputs are parsed with zod at the API edge and again at the use-case edge.
- CSP with nonces, `strict-transport-security`, `referrer-policy`, and `X-Frame-Options` via `next.config` headers.
- Rate limiting on auth and checkout (in-memory token bucket locally, Upstash optional).
- PAN: AES-GCM encrypted at rest (key from env) and shown masked (`ABCDE****F`).
- Browser mode makes no security claim. The banner says so, and demo passwords are hashed with WebCrypto PBKDF2 only to keep the code honest.

## 8. Deployment topologies

| Topology         | Command                                                                        | Notes                                          |
| ---------------- | ------------------------------------------------------------------------------ | ---------------------------------------------- |
| Local full stack | `docker compose up -d && npm run db:migrate && npm run db:seed && npm run dev` | `NEXT_PUBLIC_DATA_MODE=mysql`                  |
| Local demo       | `npm run dev:demo`                                                             | No Docker needed                               |
| Vercel demo      | Push to `main`                                                                 | Static + client only. Every PR gets a preview. |
| Self-host        | `docker compose -f compose.prod.yml up` (app + MySQL)                          | Standalone Next output                         |
