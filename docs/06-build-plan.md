# Build plan: experience, accounts, checkout, schemes, admin

The order matters: the experience overhaul sets how every later surface looks and moves, and
the checkout journey is where schemes are redeemed.

## Phase A: the new standard (experience)

The brand promise is "nothing hidden but the clasp". The shop should _perform_ the price,
not print it.

1. **The exploded price** (PDP and home): a full-bleed 3D stage. Scrolling separates the
   piece into its parts (metal body, stones, the worked detail), and each part carries its
   ₹ value. GST shows as a band around the whole piece. The piece then reassembles into the
   total. With reduced motion or a low-end device, a static exploded diagram and the ledger
   are shown instead.
2. **The live market, felt:** the price breathes when the rate ticks, and only the metal
   line moves.
3. **True size:** rings, studs and pendants at their real millimetre size on screen,
   calibrated once with a card held to the screen.
4. **Continuity:** a card opens into the product page through a View Transition, and the
   same object carries across.
5. **Rendering:** refractive diamonds, an HDR environment, tone mapping, and subtle bloom
   only on stones.
6. The listing and rates pages follow the same world, and motion tokens in the brand
   guidelines are updated.

## Phase B: identity

Mobile OTP sign-in, guest cart merge, profile and KYC, persona switcher, `/admin` shell with
roles and PII masking (ADR-0006).

## Phase C: checkout journey

Bag → contact (guest or sign in) → address (sets CGST/SGST vs IGST) → review with locked
quotes (expiry countdown, re-quote diff) → PAN gate above ₹2 L → payment via the mock gateway
(success / failure / pending / timeout) → order + tax invoice. Placement is idempotent.
Scheme balance can pay all or part of an order (E5).

## Phase D: schemes (ADR-0005)

- **Guest side:** `/schemes` shows the three plans, a calculator per plan (what you pay, what
  you get, worked against today's rate), and a plain statement of risk for flexi plans.
- **Member side:** enrol (KYC, nominee, plan, amount, due day), pay instalments, a passbook
  (₹, grams, rate per conversion), the schedule, grace and missed status, maturity, redeem at
  checkout, and early closure.
- **Admin:** plan editor, members, collections due today, maturing this month, and liability
  (₹ held + mg owed × today's rate).
- **Demo:** a time-travel control that advances the clock a month at a time.

Seeded plans:

| plan         | kind   | terms                                                                                                                                                         |
| ------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Swarna Nidhi | value  | 9 × fixed ₹ (min ₹2,000). Redeem from month 10 with making charges waived (capped at 100% of instalments paid).                                               |
| Swarna Tola  | weight | 10 × fixed ₹ (min ₹2,000), each converted to 22K at that day's rate. Month 11: the store adds one instalment, converted at that day's rate. Redeem the grams. |
| Swarna Saral | flexi  | 6–11 months, any amount ₹1,000–₹1,00,000 a month. At maturity the balance converts to 22K at that day's rate.                                                 |

## Phase E: admin (shop side)

Rates board publish/override, catalogue editor, orders and fulfilment states, offers engine,
settings, GST reports.
