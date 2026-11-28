import type { Metadata } from "next";
import { Suspense } from "react";
import { Audience } from "@/features/catalog/Audience";

export const metadata: Metadata = {
  title: "Men",
  description: "Swarna's men's collection: signets, curb chains, kadas, bands and platinum.",
};

export default function Page() {
  return (
    <Suspense fallback={<div className="h-96 bg-espresso" />}>
      <Audience
        copy={{
          eyebrow: "The men's collection",
          title: "Men",
          blurb:
            "Signets, curb chains, carved kadas and platinum bands. Heavier gauges, simple lines, and the same open breakup on every price.",
          gender: ["men", "unisex"],
          hero: ["aangan-signet-ring", "curb-chain-men", "utsav-carved-kada"],
          shortcuts: [
            ["Rings", "rings"],
            ["Chains", "chains"],
            ["Bracelets", "bracelets"],
            ["Bangles & kadas", "bangles"],
            ["Pendants", "pendants"],
            ["Coins", "coins"],
          ],
        }}
      />
    </Suspense>
  );
}
