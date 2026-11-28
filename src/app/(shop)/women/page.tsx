import type { Metadata } from "next";
import { Suspense } from "react";
import { Audience } from "@/features/catalog/Audience";

export const metadata: Metadata = {
  title: "Women",
  description:
    "Swarna's women's collection: solitaires, jhumkas, chokers, mangalsutra and everyday gold.",
};

export default function Page() {
  return (
    <Suspense fallback={<div className="h-96 bg-espresso" />}>
      <Audience
        copy={{
          eyebrow: "The women's collection",
          title: "Women",
          blurb:
            "From the Monday hoop to the wedding choker. Solitaires, jhumkas, mangalsutra and bangles, every one weighed and priced in the open.",
          gender: ["women", "unisex"],
          hero: ["taara-halo-ring", "utsav-temple-jhumkas", "panna-teardrop-pendant"],
          shortcuts: [
            ["Rings", "rings"],
            ["Earrings", "earrings"],
            ["Necklaces", "necklaces"],
            ["Bangles", "bangles"],
            ["Mangalsutra", "mangalsutra"],
            ["Nose pins", "nose-pins"],
          ],
        }}
      />
    </Suspense>
  );
}
