import type { Metadata } from "next";
import { Suspense } from "react";
import { PassbookView } from "@/features/schemes/Passbook";

export const metadata: Metadata = { title: "Passbook", robots: { index: false } };

async function Inner({ params }: { params: Promise<{ id: string }> }) {
  return <PassbookView id={(await params).id} />;
}

export default function PassbookPage({ params }: PageProps<"/schemes/my/[id]">) {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" />}>
      <Inner params={params} />
    </Suspense>
  );
}
