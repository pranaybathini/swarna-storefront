# 01 · Market & Domain Research

> Status: draft v0.1 · 2026-11-27 · Working name **Swarna** (fictional brand, renameable)
>
> Purpose: work out what an Indian online jewellery store has to do, and which parts would make a portfolio project stand out.
> Nothing here is legal or tax advice. Compliance notes describe how the demo behaves. They are not guidance for running a real business.

---

## 1. How Indian jewellery e-commerce differs from generic e-commerce

A jewellery store is not a t-shirt store with nicer photos. These six properties drive almost every design decision:

| #   | Property                                                                                                                      | Consequence for the system                                                                                                                                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Prices are computed, not set.** Price = metal weight × today's rate + making charges + stones + GST.                        | Prices come from a pricing engine and are never stored as a single number. Every price has a _breakup_.                                                                                     |
| 2   | **Rates move every day, and sometimes within the day.**                                                                       | A cart line carries a **price quote with an expiry**. Checkout re-quotes and shows any difference. Orders freeze the breakup they were sold at.                                             |
| 3   | **Inventory is often one unique piece.** Two "identical" rings differ in gross and net weight, and each has its own **HUID**. | We model a _design_ (product), its _variants_ (karat, size, colour) and its _physical pieces_ (inventory items with actual weights). Made-to-order designs have no piece until one is made. |
| 4   | **Trust is the product.** Hallmarking, certificates, exchange and buyback policies, transparent breakup.                      | The PDP shows HUID and hallmark, the certificate, the full price breakup and the exchange value.                                                                                            |
| 5   | **Customers keep jewellery for decades.** It is an asset as much as an accessory.                                             | A "My Collection" vault values what customers own at live rates, which few stores offer.                                                                                                    |
| 6   | **Savings schemes are a large customer-acquisition channel.**                                                                 | First-class scheme module with enrolments, instalments, maturity and redemption at checkout.                                                                                                |

## 2. Competitive feature scan

Sources: third-party comparisons and app listings (see §6). Brand policies change and some sources conflict, so read these as patterns rather than verified facts about any one brand.

| Feature                        | Tanishq        | CaratLane                        | BlueStone | Kalyan / Malabar  | Notes                                           |
| ------------------------------ | -------------- | -------------------------------- | --------- | ----------------- | ----------------------------------------------- |
| Daily gold-rate ticker         | ✓              | —                                | —         | ✓                 | Users check it often. Drives return visits.     |
| Price breakup on PDP           | ✓              | ✓                                | ✓         | partial           | Table-stakes for trust.                         |
| Lifetime exchange / buyback    | ✓              | ✓ (100% gold, tiered for stones) | ✓         | ✓                 | Exchange % differs by component.                |
| 15–30 day returns              | ✓              | ✓                                | ✓         | varies            |                                                 |
| Try at home                    | —              | ✓ (up to 5 designs)              | disputed  | —                 | Out of scope (logistics).                       |
| Virtual try-on (AR)            | ✓              | ✓                                | ✓         | —                 | Stretch goal.                                   |
| Savings scheme (10–11 months)  | Golden Harvest | Treasure Chest                   | Gold Mine | Golden Bloom etc. | §4.3                                            |
| Digital gold                   | ✓              | —                                | —         | some              | Out of scope (regulated product).               |
| Certified diamonds (IGI/GIA)   | ✓              | ✓                                | ✓         | ✓                 | Certificate number plus a link on the PDP.      |
| Expert chat / video call       | ✓              | ✓                                | ✓         | —                 | Stretch goal.                                   |
| Valuation of _owned_ jewellery | —              | —                                | —         | —                 | **Gap → our differentiator** ("My Collection"). |
| Rate alerts                    | —              | —                                | —         | —                 | **Gap → differentiator.**                       |

**Takeaway:** the basics are a breakup, trust signals, schemes, exchange and the rate ticker. The parts that would make this project stand out are **price transparency taken all the way** (live quote, quote lock, diff on re-quote), **owned-jewellery valuation** and **rate alerts and charts**.

## 3. Product taxonomy

- **Categories:** Rings, Earrings, Necklaces, Pendants, Chains, Bangles, Bracelets, Mangalsutra, Nose pins, Anklets, Maang tikka, Coins & Bars.
- **Metals and purities:**
  - Gold: 24K (999), 22K (916), 18K (750), 14K (585), 9K (375)
  - Silver: 999, 925 (sterling)
  - Platinum: 950
- **Gold colours:** yellow, rose, white.
- **Stones:** diamond (carat, colour, clarity, cut, certificate), gemstones (ruby, emerald, sapphire…), polki/kundan, pearls, CZ/American diamond (low value).
- **Facets for filtering:** metal, purity, price band, weight band, occasion (daily wear, wedding, festive, gifting), gender, stone, collection, ready-to-ship vs made-to-order, size.

## 4. India-specific domain rules (how the demo models them)

### 4.1 GST

- Gold, silver, platinum and jewellery (HSN **7113**, coins 7118, bars 7108) are taxed at **3%**. GST 2.0's rate rationalisation kept this rate unchanged.
- **Making charges are where sources disagree.** Consumer sources often say "3% on gold + 5% on making". More technical sources say the 5% (SAC 9988, job work) applies only when labour is billed separately, for example custom orders or remaking the customer's own gold. Ready-made jewellery sold as a composite supply attracts 3% on the full value.
  → **Decision:** a configurable `GstPolicy`. The default is _composite_ (3% on everything). An _itemised_ mode taxes making charges at 5%. Admins can switch between them, and invoices show whichever policy applied.
- **Place of supply:** if the seller and the shipping address are in the same state, the tax splits into CGST 1.5% + SGST 1.5%. Otherwise it is IGST 3%.
- **Discounts shown on the invoice reduce the taxable value**, so GST is computed _after_ discounts.
- **Old-gold exchange:** GST is generally computed on the net difference. This is a Phase 2 item.
- **Rounding:** each tax component is rounded half-up to the paisa. The invoice total rounds to the rupee with an explicit "Round off" line.

### 4.2 Hallmarking (BIS)

- Hallmarking with a 6-digit **HUID** has been mandatory since 2021 in notified districts. Coverage grew to 392 districts by Aug 2026. A mark consists of the BIS logo, the purity grade (e.g. `22K916`) and the HUID.
- Grades: BIS's Oct-2026 brief lists 9K–24K as mandatory. One Mar-2026 report called 9K voluntary. Either way, the demo shows HUIDs on all gold.
- Silver HUID hallmarking is voluntary under IS 2112:2025. Articles under 2 g are exempt.
- → Every inventory piece has a `huid` field. The PDP shows it, along with a "Verify on BIS Care" explainer.

### 4.3 Savings schemes

- Under the Companies Act 2013 deposit rules, the classic schemes ("pay 11, the jeweller pays the 12th") were treated as public deposits. Tanishq closed Golden Harvest in 2014.
- Today's schemes are structured as **advances against the purchase of goods**: typically 10 monthly instalments and a _discount_ of 55–75% of one instalment at redemption, which must happen within roughly 365–400 days.
- → The demo supports two plan types:
  1. **Value plan:** fixed monthly amount, with a bonus of X% of one instalment on redemption. Redemption window: month 11–13.
  2. **Weight plan:** each instalment buys grams at that day's rate. Redeemed against grams, which protects the customer from rate rises.
- Rules: grace period for late instalments, early closure (no bonus), redemption only against jewellery (not coins), and an admin view of outstanding liability.

### 4.4 KYC and payment limits (Income-tax)

- **PAN is required** for purchases above ₹2 lakh, whatever the payment mode (Rule 114B). Form 97 replaced Form 60 from 1 Apr 2026.
- **Cash of ₹2 lakh or more is prohibited** (s.269ST, now s.186 of the IT Act 2025). The demo checks this as a cash-on-delivery or pay-at-store guard.
- → Checkout asks for PAN when the order total exceeds ₹2 lakh. COD is disabled above that threshold.

### 4.5 Privacy (DPDP Act 2023)

- Explicit consent, purpose limitation, and the rights to access, correct and erase data.
- → An account page offers "Download my data" (JSON) and "Delete my account". Marketing consent is a separate toggle.

## 5. Metal-rate data

- Jewellers publish a daily **board rate**, usually derived from IBJA or MCX rates plus their own margin. That makes the admin-set rate the realistic source of truth, with an API feed as input.
- Candidate feeds:
  - goldprice.dev: free tier, 30 days of history, commercial use allowed
  - MetalflowAPI: free tier with daily closes in INR from 1968, 24 h delay
  - Metals.dev: USD/oz, needs conversion
- → A `RateProvider` port with three adapters: **Seed** (bundled history plus a deterministic simulated intraday walk, used in the Vercel demo and in tests), **Live** (one external API, server mode only, fetched by cron) and **Manual** (admin board rate overrides).

## 6. Sources

- GST: [Razorpay](https://razorpay.com/learn/gst-rates-on-gold/), [TaxGarden](https://taxgarden.in/blog/gst-on-gold-jewellery-india-rates-hsn-2026), [Vakilsearch](https://vakilsearch.com/article/gst-on-gold/), [IIFL – HSN & invoice](https://www.iifl.com/blogs/gold-loan/gst-on-gold-jewellery-in-india-hsn-code-rate-and-invoice-rules), [Axis Max Life](https://www.axismaxlife.com/blog/tax-savings/gst-on-gold)
- Hallmarking: [BIS brief (Oct 2026)](https://www.bis.gov.in/wp-content/uploads/2020/12/brief-on-Hallmarking.pdf), [BIS – Jewellers](https://www.bis.gov.in/hallmarking-jewellers/?lang=en), [NewsOnAir (Mar 2026)](https://www.newsonair.gov.in/govt-adds-7-more-districts-in-6th-phase-of-mandatory-gold-hallmarking), [gfolio](https://gfolio.in/bis-hallmark-rules-india-2026-huid-guide/)
- Schemes: [Business Standard (2014)](https://www.business-standard.com/article/companies/tanishq-pulls-the-plug-on-gold-deposit-schemes-114071200588_1.html), [TaxGuru](https://taxguru.in/company-law/gold-installment-schemes-mca-scanner.html), [BankBazaar](https://www.bankbazaar.com/gold-rate/tanishq-gold-schemes.html), [Gullak](https://gullak.money/blog/gold-schemes/)
- KYC and cash: [IIFL – PAN rule](https://www.iifl.com/blogs/gold-loan/pan-card-requirement-for-gold-purchase-in-india-above-rs-2-lakh-cash-rule), [IIFL – 269ST](https://www.iifl.com/blogs/gold-loan/gold-cash-purchase-limit-india), [TaxConcept](https://taxconcept.net/income-tax/guidelines-for-cash-gold-purchases-pan-and-aadhaar-rules/)
- Competitors: [nuyug comparison](https://nuyug.com/blogs/news/caratlane-vs-mia-vs-nuyug-real-gold-demi-fine-comparison-2026), [Tirupati Alankar app roundup](https://www.tirupatialankar.com/blog/best-jewellery-apps-india), [BusinessOutreach – BlueStone](https://www.businessoutreach.in/bluestone-success-story/)
- Rate APIs: [goldprice.dev](https://goldprice.dev/), [MetalflowAPI](https://metalflowapi.com/), [Metals.dev](https://metals.dev/docs), [GoldAPI.io](https://www.goldapi.io/)
