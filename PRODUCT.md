# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary: Indian fine-jewellery buyers.** That covers first-time buyers who want trust and a clear price, and family or wedding buyers who track the gold rate and use savings schemes. They often shop on a phone, compare carefully across days, and distrust opaque pricing (making charges, "MRP" anchors). Their job is to choose a piece and understand exactly what they are paying for.
- **Secondary: people evaluating the open-source project** (recruiters, engineers). They reach it through the demo banner, `/rates` and `/brand`. The store must not bend toward them; its quality as a real store _is_ the showcase.
- Store staff and owners use the admin (an Operate surface, later milestone).

## Product Purpose

An open-source, production-grade reference build of an Indian fine-jewellery store (working name **Swarna**, a fictional brand). Success means a buyer can browse, see a live and honest price breakup, and buy with confidence. It also means other jewellers could adopt its Open Jewellery Standard.

## Positioning

"The jeweller that shows its working." Every price is computed live from weight × today's rate + making + stones + GST, and is always expandable into its breakup. Rates are timestamped. Quotes are held and expire visibly. A "My Collection" vault values what you already own. Competitors show partial breakups; none values owned jewellery or offers rate alerts.

## Operating Context

- Prices move with the daily metal rate (a board rate set by the store, or a simulated market in the demo).
- Indian conventions: ₹ with lakh/crore grouping, karat plus fineness (22K · 916), BIS hallmark and HUID, GST 3% (CGST/SGST or IGST), PAN above ₹2 lakh.
- Two data modes: MySQL (local or self-hosted) or entirely in the browser (the Vercel demo, with a persistent "demo store" banner).

## Capabilities and Constraints

- See docs/02-prd.md for the feature list and milestones. M1 surfaces: home, category listing with facets, product page with live breakup and a 3D viewer, rates page with charts.
- Product imagery is **procedural 3D (three.js)**. There is no photography, so no real product photos or lifestyle shots may be faked.
- No real payment provider (Mock gateway only).
- Stack: Next.js 16 App Router (Cache Components), React 19, Tailwind v4, TanStack Query, framework-free core.

## Brand Commitments

**docs/05-brand-guidelines.md is binding** (confirmed 2026-11-27): voice, palette, typography, motion, signature components, and the Open Jewellery Standard (OJS) rules. UI work cites OJS rule IDs.

## Evidence on Hand

- Seed catalogue: 36 original designs (seed/catalog.ts) with realistic weights, stones and making charges.
- The rate data is simulated and must always be labelled "Simulated".
- No customers, testimonials, press, reviews or ratings exist. Never fabricate them.

## Product Principles

1. Transparency over persuasion: show the maths and never invent urgency (OJS-P, OJS-H).
2. Precision is warmth: exact weights, purities and timestamps, explained kindly.
3. Jewellery outlives trends: design for heirloom value, not seasonal hype.
4. One store, two runtimes: every feature works the same in MySQL and browser mode.

## Accessibility & Inclusion

WCAG 2.2 AA minimum. Changes are never shown by colour alone. Prices use tabular figures. Reduced motion is respected. The audience is diverse in age, gender and skin tone, and jewellery is not framed as women-only or bridal-only (OJS-A).
