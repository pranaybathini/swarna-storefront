# ADR-0003 · Cart lines hold expiring price quotes

- Status: Accepted · 2026-11-27

## Context

Metal rates change daily or intraday. If the cart recomputed prices silently, users would see surprise totals. If prices froze forever, the store would sell below cost.

## Decision

- Adding an item to the cart creates a **Quote**: the full breakup, the rate snapshot IDs and `expiresAt` (default TTL 15 min, configurable by the admin).
- When the quote expires, the cart shows "Rates updated" with a per-line diff. The user must accept the new quote before paying.
- `placeOrder` always re-quotes authoritatively and rejects with `PriceChanged` if the result differs from the accepted quote.
- Order lines store the **frozen breakup** they were sold at. Invoices are never recomputed.

## Consequences

- ✅ Prices are transparent, auditable and safe against rate moves.
- ⚠️ Adds a small amount of UI state (countdown, diff modal), which is covered by e2e tests with a controllable `Clock`.
