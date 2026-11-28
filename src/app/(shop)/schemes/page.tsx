import type { Metadata } from "next";
import { Suspense } from "react";
import { SchemesHome } from "@/features/schemes/SchemesHome";
import { serverCall } from "@/server/data";

export const metadata: Metadata = {
  title: "Gold savings schemes",
  description:
    "Save towards jewellery from ₹1,000 a month: making charges waived, gold bought at each day's rate with month 11 on us, or a flexible plan.",
};

async function Plans() {
  const r = await serverCall("schemes.plans", {});
  return <SchemesHome initialPlans={r.ok ? r.value : undefined} />;
}

export default function SchemesPage() {
  return (
    <Suspense fallback={<div className="min-h-[80vh]" />}>
      <Plans />
    </Suspense>
  );
}
