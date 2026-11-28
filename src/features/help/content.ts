/**
 * Help, about and policy pages. Swarna is a fictional store: nothing here names a real address,
 * phone number or account, and policies describe how the demo behaves (OJS-H: no invented claims).
 */
export interface HelpSection {
  h: string;
  p: string[];
}
export interface HelpPage {
  slug: string;
  group: "Customer service" | "About Swarna" | "Gold savings" | "Legal";
  title: string;
  lede: string;
  sections: HelpSection[];
  links?: [string, string][];
}

export const HELP: HelpPage[] = [
  {
    slug: "contact",
    group: "Customer service",
    title: "Contact us",
    lede: "Swarna is a demo store, so there is no showroom, phone line or inbox. Here is how a real store built on it would be reached, and how to reach the project today.",
    sections: [
      {
        h: "In a live store",
        p: [
          "Each deployment sets its own address, GSTIN, phone number and service hours in the admin settings. They then appear here, on invoices and in order emails.",
          "A real store should answer within one working day, and give its BIS registration on request.",
        ],
      },
      {
        h: "Reaching the project",
        p: [
          'Questions, bugs and ideas belong on the project\'s issue tracker. The "Source & docs" link in the demo banner goes to the repository.',
        ],
      },
      {
        h: "Social",
        p: [
          "There are no Swarna accounts on Instagram, YouTube or Pinterest. The icons in the footer show where a store's channels would go. Anyone claiming to be Swarna on social media is not us.",
        ],
      },
    ],
    links: [
      ["Track an order", "/account"],
      ["Returns and exchanges", "/help/returns"],
    ],
  },
  {
    slug: "faqs",
    group: "Customer service",
    title: "Frequently asked questions",
    lede: "Short answers about prices, purity and delivery.",
    sections: [
      {
        h: "Why does the price change every day?",
        p: [
          "Gold is priced per gram, and the rate moves daily. Every piece is net weight times today's rate, plus making, stones and 3% GST. You see each part on the product page, and the rate's time and source next to it.",
        ],
      },
      {
        h: 'What does "held price" mean?',
        p: [
          "When you add a piece to your bag, its price is held for 15 minutes. If the rate moves before you pay, checkout shows you both totals and lets you choose. We never charge a changed price silently.",
        ],
      },
      {
        h: "Gross weight or net weight?",
        p: [
          "Gross weight is the whole piece. Net weight is the metal alone, without stones, enamel or threads, and only the net weight is charged at the gold rate.",
        ],
      },
      {
        h: "Is every piece hallmarked?",
        p: [
          "Every gold piece carries a BIS hallmark with a six-character HUID, which you can check in the BIS Care app. Silver and platinum carry their own purity marks.",
        ],
      },
      {
        h: "Do you need my PAN?",
        p: ["Only for orders of ₹2 lakh or more, as Indian tax rules require."],
      },
    ],
  },
  {
    slug: "shipping",
    group: "Customer service",
    title: "Shipping",
    lede: "Insured, tamper-evident and tracked from the counter to your door.",
    sections: [
      {
        h: "How long it takes",
        p: [
          "Ready-to-ship pieces leave in two working days. Made-to-order pieces take 12 to 18 days, and the product page says which a piece is.",
          "Delivery within India usually takes three to six days after dispatch.",
        ],
      },
      {
        h: "Insurance and handover",
        p: [
          "Every parcel is insured for its invoice value until it is in your hands. The courier asks for a one-time code at the door, and a parcel never goes to a neighbour or a locker.",
        ],
      },
      {
        h: "In the demo",
        p: [
          "Orders move through packed, shipped and delivered when a staff member advances them in the admin. Nothing is actually sent.",
        ],
      },
    ],
    links: [["Track an order", "/account"]],
  },
  {
    slug: "returns",
    group: "Customer service",
    title: "Returns and exchanges",
    lede: "Fifteen days from delivery, for a refund or an exchange at the same value.",
    sections: [
      {
        h: "How to start",
        p: [
          'Open the order from your account and choose "Return or exchange". Tell us why in a line. We arrange an insured pickup.',
        ],
      },
      {
        h: "What we check",
        p: [
          "The piece is inspected for its hallmark, HUID, weight and condition. Approved returns are refunded in full, including GST, to the original payment method. Exchanges become a credit note for the full value.",
        ],
      },
      {
        h: "After fifteen days",
        p: [
          "You can still exchange old gold at the store, at that day's rate for its net weight and purity. The exchange table is published in the store settings.",
        ],
      },
    ],
    links: [
      ["Refund policy", "/help/refunds"],
      ["Your orders", "/account"],
    ],
  },
  {
    slug: "care",
    group: "Customer service",
    title: "Jewellery care",
    lede: "Gold keeps for generations. A little care keeps it bright.",
    sections: [
      {
        h: "Everyday",
        p: [
          "Put jewellery on last, after perfume and lotion, and take it off first. Keep pieces apart, in soft pouches, so harder stones don't scratch softer gold.",
        ],
      },
      {
        h: "Cleaning",
        p: [
          "Warm water, a drop of mild soap and a soft brush. Rinse, then pat dry. Pearls only need a damp cloth, and no soaking.",
        ],
      },
      {
        h: "Once a year",
        p: [
          "Have the prongs and clasps checked. Any jeweller can tighten a setting before a stone works loose.",
        ],
      },
    ],
  },
  {
    slug: "story",
    group: "About Swarna",
    title: "Our story",
    lede: "Swarna is a fictional jeweller and an open-source project. It exists to show what an honest jewellery store looks like when it is built well.",
    sections: [
      {
        h: "Why build it",
        p: [
          'Buying gold in India means trusting a number you can\'t see into. Making charges hide inside "MRP", and rates go unstated. Swarna shows its working instead: every price opens into metal, making, stones and tax, at a rate that is named and timed.',
        ],
      },
      {
        h: "The Open Jewellery Standard",
        p: [
          "The rules the store follows are written down as the Open Jewellery Standard, for any jeweller to adopt: price transparency, weight and purity disclosure, certification, fair exchange and honest persuasion.",
        ],
      },
    ],
    links: [
      ["How we price", "/#pricing"],
      ["Craftsmanship", "/help/craftsmanship"],
    ],
  },
  {
    slug: "craftsmanship",
    group: "About Swarna",
    title: "Craftsmanship",
    lede: "Making charges pay for hands and hours. Here is what they buy.",
    sections: [
      {
        h: "Casting, hand-finishing, setting",
        p: [
          "Plain bands and chains are mostly machine-made and carry the lowest making charge. Temple work, kundan and filigree are made by hand over days, and carry more. The charge is shown per piece, as a percentage or per gram, so you can compare like with like.",
        ],
      },
      {
        h: "Stones",
        p: [
          "Diamonds above 0.30 ct come with an IGI or GIA certificate number on the product page. Lab-grown diamonds are always labelled lab-grown.",
        ],
      },
    ],
    links: [["Hallmarking", "/help/hallmarking"]],
  },
  {
    slug: "hallmarking",
    group: "About Swarna",
    title: "Hallmarking",
    lede: "Every gold piece carries a BIS hallmark and a unique HUID.",
    sections: [
      {
        h: "What the hallmark says",
        p: [
          "Three marks: the BIS logo, the purity in karat and fineness (for example 22K916), and a six-character HUID that identifies that one piece.",
        ],
      },
      {
        h: "Check it yourself",
        p: [
          "Enter the HUID in the BIS Care app to see the purity, the jeweller and the assaying centre. Product pages show the HUID of the piece in stock. Made-to-order pieces get theirs when they are made.",
        ],
      },
    ],
  },
  {
    slug: "store",
    group: "About Swarna",
    title: "Store information",
    lede: "The demo store is set in Hyderabad, Telangana, for its GST state. It has no physical address.",
    sections: [
      {
        h: "Registration",
        p: [
          "The GSTIN on demo invoices is a format example, not a real registration. A real deployment sets its own in the admin.",
        ],
      },
      {
        h: "Hours",
        p: [
          "A live store would publish its counter hours here. The demo is open whenever your browser is.",
        ],
      },
    ],
  },
  {
    slug: "scheme-faqs",
    group: "Gold savings",
    title: "Savings scheme questions",
    lede: "How the monthly plans work, in plain words.",
    sections: [
      {
        h: "Is this an investment?",
        p: [
          "No. A scheme is an advance towards jewellery you'll buy from the store. It earns no interest and promises no return. What you can redeem depends on the plan and, for gold-weight plans, on the rate on each payment date.",
        ],
      },
      {
        h: "Why at most 11 months?",
        p: [
          "Indian deposit rules treat advances held longer than 365 days differently, so every plan matures and is redeemed within a year of the first payment.",
        ],
      },
      {
        h: "What if I miss a month?",
        p: [
          "Each plan has a grace period. Miss it more often than the plan allows and the benefit lapses, but your money stays yours and can be redeemed for jewellery.",
        ],
      },
      {
        h: "Are the terms in the demo real?",
        p: [
          "No. The plans are configurable demo terms set by the store's admin, and are always labelled as simulated.",
        ],
      },
    ],
    links: [
      ["Explore schemes", "/schemes"],
      ["Scheme terms", "/help/scheme-terms"],
    ],
  },
  {
    slug: "photo-credits",
    group: "Legal",
    title: "Photo credits and licences",
    lede: "Where the photographs on this demo store come from, and what you may do with them.",
    sections: [
      {
        h: "Where they come from",
        p: [
          "The jewellery photographs are free stock images from Pexels. They show similar designs, not the exact pieces on sale, and are there for illustration only. The store shows no photographs of people.",
        ],
      },
      {
        h: "Licence",
        p: [
          "Pexels photographs are free to use, including commercially, without asking or crediting the photographer. You may not sell them unaltered or compile them into a competing stock service. The full list of photographs is in CREDITS.md in the repository.",
        ],
      },
      {
        h: "If you run this as a real store",
        p: [
          "Replace every stock photograph with your own. Staff can upload product photographs from the admin product page; they appear in place of the stock image.",
        ],
      },
    ],
  },
  {
    slug: "terms",
    group: "Legal",
    title: "Terms and conditions",
    lede: "Demo terms for a fictional store. A real deployment replaces this page with its own, reviewed by counsel.",
    sections: [
      {
        h: "Prices",
        p: [
          "Prices are computed from the rate in force when you add a piece, held for the time shown, then re-quoted. An order is accepted when payment succeeds.",
        ],
      },
      {
        h: "Simulation",
        p: [
          "Rates in the demo are simulated. Payments run through a mock gateway and no money moves. Orders, schemes and accounts live in your browser and can be reset from the demo banner.",
        ],
      },
    ],
  },
  {
    slug: "privacy",
    group: "Legal",
    title: "Privacy policy",
    lede: "What the store keeps, and why.",
    sections: [
      {
        h: "What we collect",
        p: [
          "Your mobile number to sign in, your address to deliver, and your PAN only when the law requires it. For schemes, the details a jewellery advance needs: name as on PAN, date of birth and a nominee. Never Aadhaar.",
        ],
      },
      {
        h: "Who sees it",
        p: [
          "Staff see personal details masked. Only the store's admin can reveal a field, and every reveal is logged. You can export or delete your account from the account page.",
        ],
      },
      {
        h: "In the demo",
        p: ["Everything stays in this browser's storage. Nothing is sent to a server."],
      },
    ],
  },
  {
    slug: "refunds",
    group: "Legal",
    title: "Refund policy",
    lede: "Full refunds, including GST, within fifteen days of delivery.",
    sections: [
      {
        h: "How refunds are paid",
        p: [
          "To the original payment method within seven working days of approval. Exchanges are settled as a credit note at the same value. Cancelled orders that were already paid are refunded in full.",
        ],
      },
    ],
    links: [["Returns and exchanges", "/help/returns"]],
  },
  {
    slug: "scheme-terms",
    group: "Legal",
    title: "Scheme terms",
    lede: "The rules every savings plan in the demo follows. Each plan's own figures are on its page.",
    sections: [
      {
        h: "Payments",
        p: [
          "Instalments are due on the same date each month, with the grace days the plan states. Payments are recorded in an append-only passbook and are never edited.",
        ],
      },
      {
        h: "Redemption",
        p: [
          "At maturity the balance can be used towards jewellery within the plan's redemption window. Value plans redeem at the rupee value paid. Weight plans redeem the grams accumulated at each payment's rate.",
        ],
      },
      {
        h: "Closing early",
        p: [
          "After the minimum months stated by the plan, a scheme can be closed early and redeemed for jewellery. The benefit then lapses.",
        ],
      },
      {
        h: "Simulation",
        p: [
          "All plans, benefits and rates in this demo are simulated and configurable by the store's admin. Nothing here is a deposit, an investment or a promise of return.",
        ],
      },
    ],
  },
];

export const helpBySlug = (slug: string) => HELP.find((h) => h.slug === slug);
