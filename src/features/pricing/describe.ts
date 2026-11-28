import type { MakingRule, Stone } from "@/core/domain/catalog";
import { formatBp, formatCarats, formatINR, formatRate } from "@/core/domain/format";
import type { CentiCarats } from "@/core/domain/units";

export function describeMaking(rule: MakingRule): string {
  switch (rule.kind) {
    case "percent":
      return `${formatBp(rule.rate)} of metal value`;
    case "perGram":
      return `${formatRate(rule.rate)} of metal`;
    case "flat":
      return `flat ${formatINR(rule.amount)}`;
    case "tiered":
      return "by weight band";
  }
}

const STONE_NAMES: Record<Stone["kind"], string> = {
  diamond: "Diamond",
  ruby: "Ruby",
  emerald: "Emerald",
  sapphire: "Sapphire",
  pearl: "Pearl",
  polki: "Polki",
  cz: "CZ",
};

export function describeStones(stones: Stone[]): string {
  if (!stones.length) return "";
  return stones
    .map(
      (s) =>
        `${STONE_NAMES[s.kind]}${s.labGrown ? " (lab-grown)" : ""} ${s.count > 1 ? `×${s.count}, ` : ""}${formatCarats(s.weight as CentiCarats)}`,
    )
    .join(" · ");
}

export const stoneName = (k: Stone["kind"]) => STONE_NAMES[k];
