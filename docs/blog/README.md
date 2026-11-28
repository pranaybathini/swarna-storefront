# Blog series: _Building Swarna_

A build-in-public series that walks through designing, building and shipping a production-grade Indian jewellery store, frontend and backend. Every post links to real commits and PRs in this repo.

Publishing cadence: about one post per milestone. Drafts live in `docs/blog/drafts/` and are cross-posted to the author's blog.

| #   | Working title                                                                  | Milestone | Core topics                                                                                                    |
| --- | ------------------------------------------------------------------------------ | --------- | -------------------------------------------------------------------------------------------------------------- |
| 1   | **Why a jewellery store is the hardest "simple" e-commerce site**              | M0        | Domain research, computed prices, unique inventory, GST/HUID/schemes, PRD-as-code                              |
| 2   | **One codebase, two runtimes: MySQL in Docker and IndexedDB on Vercel**        | M0        | Ports and adapters, a framework-free core, the `api` facade, tree-shaking adapters, contract tests across both |
| 3   | **Money is not a float: building a GST-correct pricing engine**                | M0–M1     | Paise/mg branded types, basis points, BigInt mulDiv, per-component rounding, property tests with fast-check    |
| 4   | **Brand guidelines as code, and an open standard for honest jewellery retail** | M1        | Tokens as source of truth, a contrast check in CI, a living `/brand` route, writing OJS                        |
| 5   | **Live rates without lying: quotes, expiry and price-change diffs**            | M2        | Quote lock UX, controllable `Clock`, optimistic piece reservation, idempotent orders                           |
| 6   | **Integrating payments properly (Razorpay walkthrough)**                       | Blog-only | See the detailed outline below                                                                                 |
| 7   | **Building the admin: RBAC, audit logs and a daily rate board**                | M3        | Authorisation in use-cases, audit diffs, rate publish → reprice fan-out                                        |
| 8   | **My Collection: valuing the jewellery people already own**                    | M4        | Vault data model, valuation over time, rate alerts, DPDP export/delete                                         |
| 9   | **Savings schemes and an offer engine without spaghetti**                      | M5        | Rule engine (conditions/actions), stacking policy, scheme state machine, time-travel demo                      |
| 10  | **Shipping it: performance, accessibility, SEO and the launch checklist**      | M6        | Lighthouse CI budgets, axe, JSON-LD, SSG + client pricing hydration, retrospective                             |

---

## Post 6: Integrating payments properly (detailed outline)

> The demo ships with a **Mock** payment gateway only. This post shows how a real provider plugs into the same `PaymentGateway` port. The code lives on a `blog/razorpay` branch so `main` stays provider-free.

1. **Why payments are a backend problem.** The client never decides that an order is paid. Explain the trust boundary.
2. **The port:** `createIntent(order) → {providerOrderId}`, `verify(payload)`, `refund(paymentId, amount)`, `parseWebhook(req)`. Why the Mock adapter came first and what it simulates (success, failure, pending, timeout).
3. **Order and payment state machines:** `created → pending_payment → paid → fulfilled` plus `failed/expired/refunded`. Allowed transitions are encoded once and enforced in the use-case.
4. **Razorpay flow end to end:**
   - server creates the Razorpay Order (amount in paise, matching our money model, plus a receipt holding our order ID)
   - client opens Checkout with `order_id`
   - handler returns `razorpay_payment_id`, `razorpay_order_id` and `razorpay_signature`
   - server verifies the HMAC-SHA256 signature with a timing-safe compare
   - only then does the order move to `paid`
5. **Webhooks as the source of truth:**
   - verify the `X-Razorpay-Signature` against the raw body
   - store event IDs for idempotency (deliveries are at least once)
   - handle `payment.captured`, `payment.failed`, `refund.processed`
   - reconcile when the browser callback never arrives (the user closed the tab)
6. **Idempotency everywhere:** checkout idempotency key → one provider order per attempt; webhook dedupe table; safe retries.
7. **Inventory and price under payment latency:** reserve pieces with a TTL during `pending_payment`, release them on expiry. Re-quote rules if the payment window outlives the price quote.
8. **Refunds and partial refunds:** the return flow, GST credit-note implications, and why refund amounts come from frozen order lines.
9. **Compliance notes for India:** the PAN gate above ₹2 lakh, cash limit, saved cards and tokenisation (RBI). No card data ever touches our servers.
10. **Testing payments:** contract tests for the port, a signature-verification unit test with fixture payloads, webhook replay tests, Playwright against test mode, and local tunnelling (`cloudflared`) for webhooks.
11. **Observability:** correlate `orderId ↔ providerOrderId ↔ paymentId` in logs, alert on stuck `pending_payment`, run a daily reconciliation job.
12. **Swapping providers:** what changes (one adapter) and what doesn't (everything else). Brief notes on Cashfree, PayU and Stripe India.

Further reading to cite (verify the links at writing time): Razorpay Orders API, the payment signature verification and webhooks docs, and the RBI card-on-file tokenisation circulars.
