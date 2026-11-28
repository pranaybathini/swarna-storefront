import * as THREE from "three";
import { PURITIES, type GoldColour, type Purity } from "@/core/domain/metal";

/**
 * Physically based metals. Base colours approximate measured F0 reflectance of each alloy;
 * purity changes the colour honestly (OJS-C3: 18K must not be graded to look like 22K).
 */
const GOLD: Record<string, string> = {
  "24K": "#f3c25a",
  "22K": "#e9b85a",
  "18K": "#dcb46a",
  "14K": "#d1ae72",
  "9K": "#c9a77a",
};
const ROSE = "#e2a58e";
const WHITE = "#dedcd6";

export function metalColour(purity: Purity, colour?: GoldColour): string {
  const metal = PURITIES[purity].metal;
  if (metal === "silver") return "#eeeeec";
  if (metal === "platinum") return "#d4d3cf";
  if (colour === "rose") return ROSE;
  if (colour === "white") return WHITE;
  return GOLD[purity] ?? GOLD["22K"]!;
}

const cache = new Map<string, THREE.Material>();
/** Every material carries the part of the piece it stands for (read by the 3D hotspots). */
export type PartRole = "metal" | "gem" | "melee" | "pearl" | "bead";
const memo = <T extends THREE.Material>(key: string, make: () => T): T => {
  const hit = cache.get(key) as T | undefined;
  if (hit) return hit;
  const m = make();
  const k = key.split(":")[0];
  m.userData.role = (
    k === "m"
      ? "metal"
      : k === "g"
        ? "gem"
        : k === "me"
          ? "melee"
          : k === "p"
            ? "pearl"
            : k === "b"
              ? "bead"
              : "metal"
  ) satisfies PartRole;
  cache.set(key, m);
  return m;
};

export function metalMaterial(
  purity: Purity,
  colour?: GoldColour,
  finish: "polish" | "satin" | "oxidised" = "polish",
) {
  return memo(`m:${purity}:${colour}:${finish}`, () => {
    const metal = PURITIES[purity].metal;
    const base = finish === "oxidised" ? "#8d8c88" : metalColour(purity, colour);
    return new THREE.MeshPhysicalMaterial({
      color: base,
      metalness: 1,
      roughness:
        finish === "satin"
          ? 0.32
          : finish === "oxidised"
            ? 0.45
            : metal === "platinum"
              ? 0.16
              : 0.12,
      clearcoat: metal === "silver" ? 0.3 : 0,
      envMapIntensity: 1.15,
    });
  });
}

/** Main stones: transmissive with real refraction and dispersion (expensive; use sparingly). */
export function gemMaterial(hex = "#ffffff") {
  return memo(`g:${hex}`, () => {
    const diamond = hex.toLowerCase() === "#ffffff";
    // Diamonds read by their facets, not their transparency: on a light ground a transmissive
    // stone vanishes. A mirror-faceted body with a touch of iridescence gives brilliance + fire.
    if (diamond)
      return new THREE.MeshPhysicalMaterial({
        color: "#f4f6f8",
        metalness: 0.35,
        roughness: 0,
        ior: 2.42,
        specularIntensity: 1,
        iridescence: 0.35,
        iridescenceIOR: 2.2,
        envMapIntensity: 3.4,
        flatShading: true,
      });
    return new THREE.MeshPhysicalMaterial({
      color: hex,
      metalness: 0,
      roughness: 0,
      transmission: diamond ? 1 : 0.65,
      thickness: 0.6,
      ior: diamond ? 2.42 : 1.77,
      dispersion: diamond ? 5 : 0.5,
      specularIntensity: 1,
      envMapIntensity: diamond ? 2.6 : 1.6,
      attenuationColor: new THREE.Color(hex),
      attenuationDistance: diamond ? 10 : 0.6,
      flatShading: true,
    });
  });
}

/** Melee stones: cheap mirror-facet material that still sparkles under the studio lights. */
export function meleeMaterial(hex = "#ffffff") {
  return memo(
    `me:${hex}`,
    () =>
      new THREE.MeshStandardMaterial({
        color: hex === "#ffffff" ? "#f4f6f8" : hex,
        metalness: 0.4,
        roughness: 0.02,
        envMapIntensity: 3.4,
        flatShading: true,
      }),
  );
}

export function pearlMaterial(hex = "#f3ece0") {
  return memo(
    `p:${hex}`,
    () =>
      new THREE.MeshPhysicalMaterial({
        color: hex,
        roughness: 0.28,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.15,
        sheen: 1,
        sheenColor: new THREE.Color("#fff3e6"),
        iridescence: 0.55,
        iridescenceIOR: 1.6,
        envMapIntensity: 1.2,
      }),
  );
}

export function beadMaterial(hex = "#0d0c0b") {
  return memo(
    `b:${hex}`,
    () =>
      new THREE.MeshPhysicalMaterial({
        color: hex,
        roughness: 0.12,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.4,
      }),
  );
}
