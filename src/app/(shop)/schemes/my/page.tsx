import type { Metadata } from "next";
import { MySchemes } from "@/features/schemes/Passbook";

export const metadata: Metadata = { title: "Your passbooks", robots: { index: false } };

export default function MySchemesPage() {
  return <MySchemes />;
}
