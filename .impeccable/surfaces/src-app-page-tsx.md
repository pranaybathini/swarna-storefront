---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: []
---

# Home (storefront) — surface brief

Scope: `/` home page. Mode: Persuade. Code-led (no image generation on this machine).
Audience: Indian fine-jewellery buyers (PRODUCT.md). Action: open a piece / shop a category; the working action is "Add to bag" on the weighed piece and "Shop <category>".
Proof: the live pricing mechanism itself, computed by the real engine from today's (simulated, labelled) board rate. No testimonials, reviews or press exist; none may be invented.
Constraints: docs/05-brand-guidelines.md is binding (palette, Bodoni Moda + Instrument Sans, 2px radii, weight-not-bounce motion, OJS rules).

## Direction contract

THESIS: The price of jewellery is weighed, not set. The home page is the jeweller's scale, and the first thing you see is a real piece being priced line by line. It refuses the category default of a lifestyle hero carousel with a "Shop now" button over a grid of equal product cards.

OWN-WORLD: Ivory ground with Sandal bench surfaces and Kajal ink. An antique-gold hairline drawn as the balance beam and the rules of the reckoning ledger. Bodoni Moda only for the promise and section heads. Instrument Sans tabular figures for every number. Jaali lattice at 5% on the bench. Square 2px edges, hairline borders, a single soft shadow under the pan.

STORY: The visitor sees that the price = weight × today's rate + making + stones + GST and that every number is real and live. They believe Swarna hides nothing, then step through pieces on the scale, open one, or shop a category. They also see where the rate comes from (/rates).

FIRST VIEWPORT: A rate strip across the top (22K/24K/silver, change since yesterday, time, "Simulated"). On the left, about 40%: the promise "Nothing hidden but the clasp." in display-xl, with the reckoning ledger below it (net weight × rate, making, stones, GST, round-off, total), each line settling in order. On the right, about 60%: the 3D piece turning above a brass balance pan on the Sandal bench, the weight readout under the pan, and ◀ piece name ▶ to change the piece. Primary actions: "View this piece" and "Add to bag" under the total. Categories begin at the fold.

FORM: The scale (dealt lead, position 3 of 7 on my ordered list). seed:e495d1d641978ae1. Signature interaction: switching the piece re-weighs it. The pan dips and settles, the weight digits roll, and the ledger recomputes line by line. Motion grammar: weighted settle with cubic-bezier(.2,.7,.1,1), nothing bouncy, and reduced motion becomes instant.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Decision channel: the structured question tool was used instead of the decision page (no sketches rendered); the user locked "The scale" from ASCII previews.
