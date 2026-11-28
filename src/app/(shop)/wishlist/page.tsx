import type { Metadata } from "next";
import { Wishlist } from "@/features/shelf/Wishlist";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function Page() {
  return <Wishlist />;
}
