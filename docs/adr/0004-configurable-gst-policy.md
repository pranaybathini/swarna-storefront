# ADR-0004 · Configurable GST policy

- Status: Accepted · 2026-11-27

## Context

Sources disagree on GST for making charges. One reading taxes them at 3% as part of a composite supply of ready-made jewellery. The other taxes them at 5% when they are itemised as job work. Retailers' practice varies (see [research §4.1](../01-research.md#41-gst)).

## Decision

- A `GstPolicy` strategy with two implementations:
  - **composite** (default): 3% on the whole taxable value
  - **itemised**: 3% on metal and stones, 5% on making charges
- Place of supply decides CGST+SGST versus IGST, by comparing the store state with the shipping state.
- Discounts reduce the taxable value of the component they apply to before tax is calculated.
- HSN codes are attached per line (7113 jewellery, 7118 coins, 7108 bars). Rates live in settings, not code, so a future rate change is a config change.

## Consequences

- ✅ The project reflects real ambiguity honestly, and the policy is easy to test.
- ⚠️ Not tax advice. A disclaimer appears in the README and on the invoice footer in demo mode.
