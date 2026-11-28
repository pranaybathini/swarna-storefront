/**
 * What each visible part of a piece is, in plain words, for the 3D hotspots. Parts are found on
 * the model by material role (see materials.ts); this maps a role to the matching line of the
 * product's real data: weights, stones, grades, certificates.
 */
import type { ModelRecipe, Product, Stone, Variant } from "@/core/domain/catalog";
import { formatCarats, formatGrams } from "@/core/domain/format";
import { PURITIES } from "@/core/domain/metal";
import { stoneName } from "@/features/pricing/describe";
import type { PartRole } from "./materials";

export type HotspotRole = PartRole | "chain";
export interface PartNote {
  title: string;
  body: string;
}

const COLOURED = new Set<Stone["kind"]>(["ruby", "emerald", "sapphire"]);

function stoneLine(s: Stone): string {
  const bits = [
    s.count > 1 ? `${s.count} stones, ${formatCarats(s.weight)} in all` : formatCarats(s.weight),
  ];
  if (s.grade) bits.push(s.grade);
  if (s.labGrown) bits.push("lab-grown");
  if (s.certificate) bits.push(`${s.certificate.lab} certified`);
  return bits.join(" · ");
}

function bodyName(m: ModelRecipe): string {
  const p = m.params ?? {};
  switch (m.kind) {
    case "solitaire":
    case "halo":
    case "band":
      return p.signet ? "The signet" : "The band";
    case "bangle":
      return p.pair ? "The bangles" : "The bangle";
    case "kada":
      return "The kada";
    case "hoop":
      return "The hoops";
    case "stud":
      return "The setting";
    case "jhumka":
      return "The jhumki bell";
    case "pendant":
      return p.bar ? "The bar" : "The pendant";
    case "necklace":
      return p.choker ? "The kundan plates" : p.long ? "The gold beads" : "The settings";
    case "mangalsutra":
      return p.vati ? "The vati and gold beads" : "The gold beads";
    case "nosepin":
      return p.flower ? "The flower" : "The setting";
    case "coin":
    case "bar":
      return "The coin";
    case "anklet":
      return "The ghungroo bells";
    case "bracelet":
      return p.tennis ? "The setting line" : p.beads ? "The gold beads" : "The links";
    default:
      return "The metal";
  }
}

export function partNotes(
  product: Pick<Product, "model" | "craft">,
  variant: Pick<Variant, "purity" | "colour" | "netWeight" | "stones" | "huid">,
): Record<HotspotRole, PartNote> {
  const pur = PURITIES[variant.purity];
  const metalName = `${pur.label}${variant.colour && variant.colour !== "yellow" ? ` ${variant.colour}` : ""} ${pur.metal}`;
  const priced = `Weighed with the rest of the metal: ${formatGrams(variant.netWeight)} net, priced at today's ${pur.label} rate.`;
  const stones = variant.stones;
  const gem =
    stones.find((s) => COLOURED.has(s.kind)) ??
    stones
      .filter((s) => s.kind !== "pearl" && s.kind !== "polki")
      .sort((a, b) => a.count - b.count)[0];
  const melee =
    stones.filter((s) => s !== gem && s.kind !== "pearl").sort((a, b) => b.count - a.count)[0] ??
    (gem && gem.count > 2 ? gem : undefined);
  const pearl = stones.find((s) => s.kind === "pearl");

  return {
    metal: {
      title: bodyName(product.model),
      body: `${metalName}. ${priced}${variant.huid ? ` Hallmarked, HUID ${variant.huid}.` : ""}`,
    },
    chain: {
      title: "The chain",
      body: `Hand-linked ${metalName} links. ${priced}`,
    },
    gem: gem
      ? {
          title: `${COLOURED.has(gem.kind) ? "The" : "The centre"} ${stoneName(gem.kind).toLowerCase()}`,
          body: `${stoneLine(gem)}. Priced on its own weight and grade, never at the gold rate.`,
        }
      : {
          title: "The centre stone",
          body: "Set by hand and priced on its own weight and grade, never at the gold rate.",
        },
    melee: melee
      ? {
          title:
            melee.kind === "polki"
              ? "The polki"
              : `The ${melee.count > 1 ? "accent " : ""}${stoneName(melee.kind).toLowerCase()}${melee.count > 1 ? "s" : ""}`,
          body: `${stoneLine(melee)}.${melee.kind === "polki" ? " Uncut diamonds set kundan-style in pure gold foil." : " Each one is set and checked by hand."}`,
        }
      : {
          title: "The accent stones",
          body: "Small stones set and checked by hand, priced separately from the metal.",
        },
    pearl: pearl
      ? { title: "The pearls", body: `${stoneLine(pearl)}. Freshwater, hand-matched for lustre.` }
      : { title: "The pearls", body: "Freshwater pearls, hand-matched for lustre." },
    bead: {
      title: "The black beads",
      body: "Kaala mani: the black glass beads of a mangalsutra, strung between the gold. They add no weight to the gold price.",
    },
  };
}
