# ADR-0005: Savings schemes as admin-defined plans of three kinds

- Status: accepted
- Date: 2026-11-28

## Context

Indian jewellers bring customers who can't pay for a piece all at once through monthly
savings schemes. The owner described three kinds the store must offer:

1. **"Pay 9 months, collect later, no making charges."** A fixed instalment every month for 9
   months. At maturity the full amount goes towards jewellery with making charges waived.
2. **"10 months, each month buys gold at that day's price; same for the 11th month."** Every
   instalment is converted to grams at the board rate on the day it's paid. The store adds an
   11th instalment as its benefit, and that one is also converted at the rate on its own date.
3. **"Pay each month; at the end of month n, we tell you how much gold."** Flexible amounts over
   a chosen tenure. Nothing is converted until maturity, when the whole balance converts at
   that day's rate.

Legal frame (docs/01 §4.3): since the Companies (Acceptance of Deposits) Rules 2014, a scheme
must be an **advance against the purchase of goods**, not a deposit. That means: tenure within
365 days, redemption as jewellery only (no cash payout), and the store's contribution framed as
a discount or benefit on that purchase. "Pay 11, the jeweller pays the 12th" plans that return
cash are deposits, and we don't model them.

## Decision

Plans are **data**, created and edited in admin, and each plan has a `kind`:

| kind     | conversion                                    | store benefit                                            | maturity value                       |
| -------- | --------------------------------------------- | -------------------------------------------------------- | ------------------------------------ |
| `value`  | none, held as ₹                               | waive making charges (cap: % of paid)                    | paid ₹ + making waiver at redemption |
| `weight` | each instalment → mg at that day's board rate | one bonus instalment, converted at the bonus date's rate | accumulated mg × redemption-day rate |
| `flexi`  | entire balance → mg at the maturity-date rate | optional % bonus on the balance                          | (paid + bonus) / maturity rate       |

Shared parameters: `tenureMonths` (≤ 11 so redemption stays within 365 days),
`minInstalment`, `fixedAmount` (value/weight) or a min/max per month (flexi), `purity` for
conversion (22K default), `graceDays` (7), `maxMissed` (beyond this the benefit is forfeited),
`redeemWindowDays`, and `earlyClosure` (allowed after N instalments, no benefit, balance
still redeemed as jewellery).

All arithmetic uses integer paise and milligrams (ADR-0002). A conversion rounds **down** to
the milligram, so the store never credits gold it hasn't been paid for, and the remainder is
kept as a ₹ balance on the passbook. Every conversion records the rate snapshot it used.

The scheme ledger is append-only (`instalment`, `conversion`, `bonus`, `redemption`,
`closure`). The passbook balance is a fold over the ledger, and liability is the sum of
open balances valued at the current board rate (weight/flexi) or at paid ₹ (value).

## Consequences

- One engine, three seeded plans; an owner can create others without code.
- Weight plans move rate risk to the store, which the liability report must show (mg owed × today's rate).
- Flexi plans leave rate risk with the customer. The UI must say so plainly before enrolment.
- Enrolment needs KYC (ADR-0006), because scheme money is a customer advance tied to a person.
- A demo "time travel" clock (PRD J3) is needed to show maturity without waiting 9–11 months.
