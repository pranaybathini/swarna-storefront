import type { PlanKind } from "@/core/domain/scheme";

/** How each kind of plan works, in the order a member lives it. */
export const HOW: Record<PlanKind, { short: string; steps: string[]; risk: string }> = {
  value: {
    short: "Fixed monthly amount. Making charges waived at the end.",
    steps: [
      "Pay the same amount every month for 9 months.",
      "Your balance is held in rupees: what you pay is what you have.",
      "From month 10, spend it on any jewellery, and pay no making charges on jewellery worth up to your balance.",
    ],
    risk: "Your balance doesn't change with the gold rate. If gold rises, it buys a little less gold; if gold falls, a little more.",
  },
  weight: {
    short: "Each month buys gold at that day's rate. Month 11 is on us.",
    steps: [
      "Pay the same amount every month for 10 months.",
      "Each payment becomes 22K gold at that day's published rate. Your passbook shows the grams.",
      "In month 11 we add one more instalment, as gold at that day's rate. Then take jewellery for your grams.",
    ],
    risk: "You lock in gold month by month, so a rising rate works for you and a falling rate against you. Making charges apply when you redeem.",
  },
  flexi: {
    short: "Pay what you can. At the end, we tell you how much gold it buys.",
    steps: [
      "Choose 6 to 11 months. Pay any amount from ₹1,000 each month; it can change every month.",
      "Your payments add up in rupees until the scheme matures.",
      "On the maturity date, the whole balance becomes 22K gold at that day's rate, and your passbook shows exactly how much.",
    ],
    risk: "The gold you get depends on the rate on one day: your maturity date. There is no bonus; the benefit is flexibility.",
  },
};

export const FINE_PRINT = [
  "Every scheme ends within 365 days of your first instalment, as Indian rules on customer advances require. That's why no plan runs longer than 11 months.",
  "A payment is late after 7 days' grace. More than the allowed number of late payments and the benefit (making waiver or month 11) lapses, but your money and grams stay yours.",
  "You can close early after a few instalments and redeem what you've paid. The benefit doesn't apply to an early closure.",
  "Redeem in jewellery only, not cash, within the window shown on your passbook. A nominee you name can redeem if you can't.",
  "We ask for PAN, date of birth and a nominee when you join. That's all: no Aadhaar.",
];
