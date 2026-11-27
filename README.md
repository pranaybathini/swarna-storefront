# Swarna — open-source Indian fine-jewellery store

> 🚧 Pre-alpha: planning stage. *Swarna* is a working name for a **fictional** store. Nothing in this repo is tax or legal advice.

An open-source, production-grade reference build of an Indian jewellery e-commerce store. Its focus areas:

- **Live, transparent pricing.** Every price is calculated from weight × today's metal rate + making charges + stones + GST, and the full breakup is shown.
- **Rates & charts.** A rate ticker, historical charts and rate alerts.
- **Personal.** Accounts, wishlist, and *My Collection*, which values the jewellery you already own at live rates.
- **Schemes & offers.** Gold savings plans (value and weight based) and a rule-based offer engine.
- **India-correct checkout.** CGST/SGST vs IGST, a PAN gate above ₹2 lakh, a cash limit guard, and a GST tax invoice.
- **Admin.** Daily rate board, catalogue, inventory with HUIDs, orders, offers, schemes, GST reports, and an audit log.

One codebase runs in two modes:

| Mode | Backend | Use |
|---|---|---|
| `mysql` | Next.js server + MySQL 8 (Docker) | Local full stack, self-hosting |
| `browser` | None. Data is stored in IndexedDB. | Zero-cost Vercel demo |

## Docs
1. [Market & domain research](docs/01-research.md)
2. [Product requirements & roadmap](docs/02-prd.md)
3. [Architecture](docs/03-architecture.md)
4. [Engineering practices (SDLC)](docs/04-engineering-practices.md)
5. [Architecture Decision Records](docs/adr/)

## License
MIT (to be added with the scaffold).
