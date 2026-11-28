# 05 · Brand Guidelines & the Open Jewellery Standard

> Status: draft v0.1 · 2026-11-27 · Owner: design · Source of truth for tokens: `src/ui/tokens.css` (created in M0)
>
> _Swarna_ is a working name for a **fictional** brand. Run a trademark search before any public launch.

These guidelines have two parts:

- **Part I — the Open Jewellery Standard (OJS).** Brand-agnostic rules for honest, accessible, transparent jewellery retail. Any store can adopt them. Swarna is the reference implementation.
- **Part II — the Swarna brand.** Our own identity: strategy, voice, logo, colour, type, imagery, motion and components.

Part I is what makes this "a new standard": the goal is to give jewellers a checklist of trustworthy practices they can reuse, beyond one nice-looking site.

---

# Part I — The Open Jewellery Standard (OJS v0.1)

Each rule has an ID so that PRs, tests and audits can reference it (for example `// OJS-P2`). Wording follows RFC 2119: **MUST**, **SHOULD**, **MAY**.

### P · Price transparency

| ID         | Rule                                                                                                                                                              |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **OJS-P1** | Every price **MUST** be expandable into its breakup: metal value, making charges, stone value, other charges, discounts, and taxes by component.                  |
| **OJS-P2** | The metal rate used **MUST** be shown with its purity, unit (per gram), timestamp and source ("Board rate, 27 Nov 2026, 10:30 IST").                              |
| **OJS-P3** | If a price can change before payment, the user **MUST** see how long it is held (quote expiry), and any change **MUST** be shown as a diff that the user accepts. |
| **OJS-P4** | Strikethrough prices **MUST** refer to a real, recent price of the _same_ item. Fabricated "MRP" anchors are prohibited.                                          |
| **OJS-P5** | A discount **MUST** name the component it reduces ("20% off making charges"), not just "20% off".                                                                 |
| **OJS-P6** | Totals **MUST** show tax-inclusive prices, with GST split (CGST/SGST or IGST) at checkout and on the invoice, including any round-off line.                       |

### W · Weight & purity

| ID         | Rule                                                                                                                                         |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **OJS-W1** | Gross weight, net metal weight and stone weight **MUST** be shown separately, in grams to 3 decimals and carats to 2.                        |
| **OJS-W2** | Purity **MUST** be shown as karat _and_ fineness: `22K · 916`. "Pure gold" **MUST NOT** describe anything below 24K/999.                     |
| **OJS-W3** | For unique pieces, the weight shown **MUST** be that piece's actual weight. For made-to-order designs it **MUST** be labelled "approx. ±x%". |

### C · Certification & provenance

| ID         | Rule                                                                                                                                                            |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **OJS-C1** | Hallmarked items **MUST** display the BIS mark components (logo, purity grade, HUID) and explain how to verify them.                                            |
| **OJS-C2** | Diamond and gemstone certificates **MUST** name the lab and certificate number. Lab-grown stones **MUST** be labelled as lab-grown wherever the price is shown. |
| **OJS-C3** | Product photos **MUST** be true to metal colour. 18K **MUST NOT** be graded to look like 22K. Retouching may only remove dust and reflections.                  |

### X · Exchange, buyback & returns

| ID         | Rule                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **OJS-X1** | Exchange and buyback percentages **MUST** be stated per component (gold %, diamond %, gemstone %) on the product page, not buried in policy text. |
| **OJS-X2** | The return window and any deductions **MUST** be shown before checkout.                                                                           |

### H · Honest persuasion

| ID         | Rule                                                                                                                                                              |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **OJS-H1** | Countdown timers **MUST** reflect a real deadline (a quote expiry or the end of an offer). Fake scarcity ("Only 1 left!" when it isn't) is prohibited.            |
| **OJS-H2** | Rate charts **MUST NOT** be framed as investment advice. Movements are shown neutrally, never as "Buy now before gold rises!".                                    |
| **OJS-H3** | Savings schemes **MUST** state the effective benefit as both ₹ and %, the redemption window, and what happens if a payment is missed or the plan is closed early. |

### A · Accessibility & inclusion

| ID         | Rule                                                                                                                                            |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **OJS-A1** | WCAG 2.2 AA minimum. Price and rate changes **MUST NOT** rely on colour alone (use arrows plus a sign plus text).                               |
| **OJS-A2** | Numbers **MUST** use Indian digit grouping (₹1,23,456) and tabular figures wherever numbers are compared.                                       |
| **OJS-A3** | Size guides **MUST** include a method that needs no special tools.                                                                              |
| **OJS-A4** | Imagery and copy **SHOULD** represent a range of ages, genders, skin tones and body types. Jewellery is not only bridal and not only for women. |

### D · Data & privacy

| ID         | Rule                                                                                                             |
| ---------- | ---------------------------------------------------------------------------------------------------------------- |
| **OJS-D1** | PAN and other identifiers **MUST** be masked in UI (`ABCDE****F`) and encrypted at rest.                         |
| **OJS-D2** | Users **MUST** be able to export and delete their data. Marketing consent is opt-in and separate from the terms. |

> Conformance: a page meets OJS if every rule that applies to it passes. We publish an OJS checklist in `docs/ojs-checklist.md` (M6) and tag the e2e tests that verify each rule.

---

# Part II — The Swarna Brand

## 1. Strategy

**Purpose:** make buying fine jewellery as clear as it is beautiful.

**Positioning:** for modern Indian buyers who love tradition but distrust opaque pricing, Swarna is the jeweller that shows its working. Every gram, every rupee, every rate.

**Brand promise:** _"Nothing hidden but the clasp."_

**Values:**

| Value           | Means                             | Shows up as                                            |
| --------------- | --------------------------------- | ------------------------------------------------------ |
| **Transparent** | We show the maths                 | Price breakup everywhere (OJS-P)                       |
| **Crafted**     | Respect for the karigar (artisan) | Maker credits and craft notes on PDPs                  |
| **Enduring**    | Jewellery outlives trends         | My Collection, lifetime exchange, heirloom care guides |
| **Warm**        | A family jeweller, not a vault    | Human voice, hosted language, no pressure              |

**Personality sliders:**

```
Traditional ●●●○○ Modern         Opulent ●●○○○ Restrained
Playful     ●○○○○ Serious        Exclusive ●●○○○ Welcoming
Loud        ●○○○○ Quiet          Generic ○○○○○ Distinctly Indian ●●●●●
```

## 2. Verbal identity

### 2.1 Voice

**Warm, precise, unhurried.** A knowledgeable family jeweller explaining a piece across the counter.

| We are                                                     | We are not                                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Precise: "4.250 g net, 22K · 916"                          | Vague: "approx. 4 gm gold"                                                     |
| Warm: "Take your time. This price is held for 15 minutes." | Pushy: "Hurry! Prices rising!"                                                 |
| Plain: "making charges"                                    | Jargon without help: "VA 12%" (wastage) is explained the first time it appears |
| Confident: "Hallmarked. Verify it yourself."               | Defensive: "100% genuine guaranteed!!!"                                        |

### 2.2 Tone by context

| Context         | Tone                 | Example                                                                                          |
| --------------- | -------------------- | ------------------------------------------------------------------------------------------------ |
| Hero / campaign | Evocative, short     | "Made to be handed down."                                                                        |
| Product page    | Informative, sensory | "Hand-set polki in a 22K frame, with a meenakari reverse in peacock blue."                       |
| Price / breakup | Neutral, exact       | "Metal value · 4.250 g × ₹11,500/g = ₹48,875"                                                    |
| Rate change     | Calm, factual        | "Gold rates updated at 10:30. Your bag total changed by +₹212."                                  |
| Errors          | Helpful, no blame    | "We couldn't hold this piece. It was reserved a moment ago. Here are two close matches."         |
| Schemes         | Clear, numbers-first | "Pay ₹5,000 × 10 months. We add ₹3,750 (75% of one instalment) when you buy. That's 7.5% extra." |
| Admin           | Terse, operational   | "Board rate published. 312 product prices refreshed."                                            |

### 2.3 Style rules

- **Indian English:** jewellery, colour, centre, catalogue. Dates `27 Nov 2026`, time `10:30 IST`.
- **Money:**
  - `₹1,23,456`, with no space after ₹ and no "Rs." or "INR" in the UI (invoices may use INR)
  - paise only where they matter (invoices, rates)
  - lakh and crore in prose: "₹2 lakh"
- **Weight:** `4.250 g` (3 decimals, with a thin space before the unit). Carats: `0.42 ct`. Never "gm" or "gms".
- **Purity:** `22K · 916`, `18K · 750`, `Silver 925`, `Platinum 950`.
- **Capitalisation:** sentence case for everything, including buttons, headings and navigation.
- **Glossary:**
  - first use of making charges, wastage (VA), HUID, hallmark, polki, kundan, meenakari, solitaire or mangalsutra gets an inline ⓘ explanation
  - Hindi and regional craft terms are kept and _explained_, not translated away
- **Banned:** "pure gold" (below 24K), "investment-grade" (on jewellery), "best price guaranteed", fake urgency, "for her" as the only gifting frame, excess exclamation marks.

### 2.4 Microcopy library (starter)

| Slot           | Copy                                                                   |
| -------------- | ---------------------------------------------------------------------- |
| Add to bag     | "Add to bag"                                                           |
| Price held     | "Price held for 14:32"                                                 |
| Quote expired  | "Rates have moved. Review new price"                                   |
| Breakup toggle | "What's in this price?"                                                |
| Empty bag      | "Your bag is empty. Some of our favourite pieces start under ₹15,000." |
| HUID           | "HUID 7XK2P9 · Verify on BIS Care app"                                 |
| Demo banner    | "Demo store. Your data stays in this browser. Reset demo"              |

## 3. Logo

- **Wordmark:** "SWARNA" set in the display serif (§5) with tracking +80, all caps. Custom-drawn alterations:
  - the crossbar of the **A** is a single faceted diamond (a 4-point rhombus)
  - the **S** terminals are cut at 45° like a bezel
- **Monogram:** an "S" inside an octagonal bezel (an eight-facet cut). Used for the favicon, app icon, packaging seal and social avatar.
- **Lockups:** horizontal (monogram + wordmark), stacked, wordmark only.
- **Clear space:** the height of the monogram's bezel facet (≈ ¼ of the cap height) on all sides.
- **Minimum size:** wordmark 72 px / 18 mm wide. Monogram 16 px / 5 mm.
- **Colourways:** Kajal on Ivory (primary), Ivory on Kajal, Swarna Gold on Night (special and dark mode), single-colour foil for packaging.
- **Don't:**
  - stretch it, or add gradients, metallic bevels, drop shadows or glitter
  - recolour it outside the palette
  - place it on busy photography without a scrim
  - animate the diamond into a "sparkle"

## 4. Colour

Inspired by Indian materials. Gold is the accent, never the wallpaper: it should cover **≤ 10% of any screen**.

### 4.1 Core palette

| Token            | Name              | Hex       | Role                                                      |
| ---------------- | ----------------- | --------- | --------------------------------------------------------- |
| `--kajal`        | Kajal             | `#1A1612` | Primary text, primary buttons, logo                       |
| `--ivory`        | Ivory             | `#FBF8F2` | Page background                                           |
| `--sandal`       | Sandal            | `#F2EBDF` | Surfaces, cards, sections                                 |
| `--stone`        | Stone             | `#6B6259` | Secondary text, metadata                                  |
| `--swarna`       | Swarna gold       | `#B08A3E` | Decorative accents, focus rings, large display text only  |
| `--swarna-deep`  | Antique gold      | `#8A6A2B` | Gold-coloured **text** and links on Ivory                 |
| `--swarna-light` | Champagne         | `#D9BD7E` | Accent on dark surfaces, highlight fills under Kajal text |
| `--kumkum`       | Kumkum            | `#9B2C24` | Festive accent, errors, destructive actions               |
| `--panna`        | Panna (emerald)   | `#1E5B48` | Success, "in stock", confirmations                        |
| `--neelam`       | Neelam (sapphire) | `#2B3F73` | Info, links in admin, charts                              |

### 4.2 Dark ("Night") palette

| Token             | Hex              | Role           |
| ----------------- | ---------------- | -------------- |
| `--night`         | `#12100E`        | Background     |
| `--night-surface` | `#1E1B17`        | Cards          |
| `--night-text`    | `#F1EADF`        | Primary text   |
| `--night-muted`   | `#B3A89A`        | Secondary text |
| accent            | `--swarna-light` | Gold on dark   |

### 4.3 Verified contrast (WCAG 2.x)

| Pair                   | Ratio | Allowed use                                                  |
| ---------------------- | ----- | ------------------------------------------------------------ |
| Kajal on Ivory         | 16.97 | All text                                                     |
| Stone on Ivory         | 5.63  | Body and secondary text                                      |
| Stone on Sandal        | 5.04  | Body text                                                    |
| Antique gold on Ivory  | 4.74  | Text ✓ (AA)                                                  |
| Antique gold on Sandal | 4.24  | **Large text only** (≥ 24 px, or 18.5 px bold)               |
| Swarna gold on Ivory   | 3.02  | **Non-text/large display only**: icons, borders, focus rings |
| Kumkum on Ivory        | 7.13  | All text                                                     |
| Panna on Ivory         | 7.49  | All text                                                     |
| Neelam on Ivory        | 9.61  | All text                                                     |
| Kajal on Champagne     | 9.88  | Text on highlight fills                                      |
| Night text on Night    | 15.89 | All text                                                     |
| Night muted on Night   | 8.12  | Secondary text                                               |
| Champagne on Night     | 10.42 | Accent text                                                  |

The CI token test recomputes these ratios and fails if a token change breaks a pairing.

### 4.4 Metal swatches (product filters and variant pickers only)

These are colour-accurate references, never UI chrome. Each swatch always has a text label (OJS-A1).
`Yellow 22K #D4A64A` · `Yellow 18K #D9B464` · `Rose #D7A08A` · `White gold #DCDAD3` · `Silver #C9CBCC` · `Platinum #CFCFCB`

### 4.5 Data colours (rate charts)

- Gold series: `--swarna`
- Silver series: `#7D848A`
- Platinum series: `--neelam`
- Rate up/down is shown with ▲/▼, a sign and text, in **Stone**, not green or red. For a buyer, a rate rise is not "good", so the brand stays neutral (OJS-H2).

## 5. Typography

| Role                             | Typeface                                                              | Notes                                                                             |
| -------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Display (H1–H2, hero, logo base) | **Bodoni Moda** (OFL, variable optical size)                          | High contrast, echoes engraved hallmarks. Weight 400–500 only. Never below 24 px. |
| Text and UI                      | **Instrument Sans** (OFL)                                             | Calm grotesque, wide aperture, good on small screens                              |
| Numbers (prices, weights, rates) | Instrument Sans with `font-variant-numeric: tabular-nums lining-nums` | Columns align in breakup tables                                                   |
| Devanagari (Hindi locale)        | **Tiro Devanagari Hindi** (display) / **Mukta** (text)                | Metrics are tuned so line heights match the Latin fonts                           |
| Code (docs, admin IDs, HUID)     | **JetBrains Mono**                                                    | HUIDs and SKUs only                                                               |

**Type scale** (fluid, 1.250 ratio, `clamp()` between 360 and 1440 px):

| Token        | Mobile → Desktop                | Use                                         |
| ------------ | ------------------------------- | ------------------------------------------- |
| `display-xl` | 40 → 72 px / 1.05               | Hero                                        |
| `display-l`  | 32 → 52 px / 1.1                | Section titles                              |
| `h3`         | 22 → 28 px / 1.25               | Card group titles                           |
| `body-l`     | 18 px / 1.6                     | Product stories                             |
| `body`       | 16 px / 1.55                    | Default (never smaller for body)            |
| `small`      | 14 px / 1.45                    | Metadata                                    |
| `micro`      | 12 px / 1.4, +4% tracking, caps | Labels such as "22K · 916" and "HALLMARKED" |

Rules:

- One display headline per view.
- Body measure 60–75 characters.
- Prices are never set in the display serif. Numbers must be easy to read.

## 6. Layout, space & shape

- **Grid:**
  - 4 columns on mobile, 8 on tablet, 12 on desktop
  - 16 px gutters on mobile and 24 px on desktop; max content width 1320 px
  - editorial pages may break to full bleed
- **Spacing scale (4-pt):** 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Section rhythm on desktop is 96 px.
- **Radius:** `2px` for controls and `0` for imagery. Fine jewellery is crisp, not bubbly. Pills only for filter chips.
- **Borders over shadows:** 1 px `rgba(26,22,18,.12)` hairlines. One elevation level (`0 8px 24px rgba(26,22,18,.08)`), used only for popovers and the bag drawer.
- **Whitespace is a luxury signal.** No more than about 8 products visible per desktop viewport on listing pages.

## 7. Imagery & art direction

### 7.1 Product photography (the PDP set)

| #   | Shot                           | Spec                                            |
| --- | ------------------------------ | ----------------------------------------------- |
| 1   | Hero, front, on Ivory seamless | Soft key at 45°, controlled reflections, 4:5    |
| 2   | Angle / profile                | Shows depth and setting height                  |
| 3   | On model                       | Shows scale. Diverse skin tones, natural light. |
| 4   | Macro of hallmark and HUID     | Required for hallmarked items (OJS-C1)          |
| 5   | Scale reference                | Next to a ₹10 coin or in hand                   |
| 6   | Reverse / craft detail         | Meenakari backs, clasps, screw mechanisms       |

- True-to-metal colour, with a colour checker in every studio session (OJS-C3).
- Delivered as AVIF/WebP with a `sizes`-driven `srcset`. The hero is 1600×2000 at most.
- Alt text describes metal, purity, form and stones: "22K yellow gold jhumka earrings with ruby drops, front view".

### 7.2 Editorial / lifestyle

- Real Indian settings (a courtyard at golden hour, a train window, a studio with handloom textures) rather than generic luxury marble.
- Moments of handing down: grandmother to grandchild, a friend's wedding, everyday office wear.
- Avoid stock-photo clichés: the brides-only frame, men only as gift-givers, and over-the-top bling.

### 7.3 Pattern & ornament

- A single motif: the **jaali lattice**, an octagonal grid derived from the monogram's bezel. Use it at 4–6% opacity on Sandal for section backgrounds, packaging tissue and email headers.
- Never place it behind body text or prices.

### 7.4 Iconography

- Lucide line icons at 1.5 px stroke on a 24 px grid, rounded joins.
- Custom set in the same style: _purity_, _hallmark_, _weight_, _making_, _exchange_, _scheme_, _vault_.

## 8. Motion

**Principle: weight, not bounce.** Gold is heavy, so motion feels dense and settled.

| Token           | Value                      | Use                                 |
| --------------- | -------------------------- | ----------------------------------- |
| `--dur-quick`   | 140 ms                     | Hovers, toggles                     |
| `--dur-base`    | 240 ms                     | Drawers, accordions (price breakup) |
| `--dur-slow`    | 480 ms                     | Page and hero reveals               |
| `--ease-settle` | `cubic-bezier(.2,.7,.1,1)` | Default                             |
| `--ease-exit`   | `cubic-bezier(.4,0,1,1)`   | Exits                               |

Signature moments (no more than two per page):

- **The glint:** a single diagonal light sweep across a product image on first hover. 600 ms, once.
- **Rate tick:** numbers roll digit by digit when rates update.
- **Bag add:** the thumbnail settles into the bag icon.

`prefers-reduced-motion` removes all of these and keeps opacity fades of 120 ms or less. Nothing loops forever, and nothing sparkles.

## 9. Signature components

Brand rules for the components that carry the brand. Engineering specs live with the components.

| Component         | Anatomy & rules                                                                                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Price**         | Total in body-l semibold tabular figures. Below it, "incl. GST · What's in this price?". The breakup expands in place and never opens a modal (OJS-P1).                 |
| **Breakup table** | Rows for metal, making, stones, other, discount and GST, each with its calculation in Stone small text. The total row has a hairline above it.                          |
| **Rate chip**     | `22K ₹11,500/g ▲ ₹40 · 10:30 IST`. Tap to open `/rates`.                                                                                                                |
| **Purity badge**  | Micro caps `22K · 916` on Sandal, 2 px radius.                                                                                                                          |
| **Hallmark card** | BIS logo, grade and HUID in mono, with a "How to verify" link (OJS-C1).                                                                                                 |
| **Quote timer**   | `Price held for 14:32` in Stone. Only for the last 60 s does it turn Antique gold, with no flashing.                                                                    |
| **Product card**  | Image 4:5 → name (body) → metal and purity (micro) → price. Wishlist heart top-right, with a 44 px target. No badges other than "New", "Made to order" and real offers. |
| **Offer tag**     | States the component: "20% off making". Kajal text on Champagne.                                                                                                        |
| **Scheme card**   | Monthly amount, tenure, bonus in ₹ and %, maturity date (OJS-H3).                                                                                                       |

## 10. Touchpoints beyond the site

- **Invoice:** monogram, GSTIN, HSN per line, breakup per line, HUID, round-off, and a QR code linking to the order. Printable on A4 in black only.
- **Email:** 600 px with the jaali header, live text (no image-only emails), a plain-text alternative, and dark-mode safe.
- **Notifications:** factual. "22K gold is now ₹11,420/g, below your alert of ₹11,450."
- **Packaging (concept for case study):** Kajal box, Champagne foil monogram, jaali tissue, care card, hallmark explainer.
- **Social / OG images:** generated from the product data, showing image, name, purity and "Price shown live on site". No static prices in shareable images, because rates move.

## 11. Governance

- **Tokens are code:** `src/ui/tokens.css` (CSS custom properties) is the single source. The Tailwind theme reads from it.
- `/brand` route (M1): a living brand book rendered from the real tokens and components, so it can never drift out of date.
- Changes to this document go through PRs with a `brand` label. Breaking changes (logo, palette) need an ADR.
- Versioning: Brand vX.Y and OJS vX.Y are versioned independently. OJS changes are announced in the changelog.
