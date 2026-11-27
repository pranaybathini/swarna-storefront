import type { Metadata } from "next";
import { Suspense } from "react";
import { Join } from "@/features/schemes/Join";

export const metadata: Metadata = { title: "Join a savings scheme", robots: { index: false } };

async function Inner({ params }: { params: Promise<{ plan: string }> }) {
  return <Join planId={(await params).plan} />;
}

export default function JoinPage({ params }: PageProps<"/schemes/join/[plan]">) {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" />}>
      <Inner params={params} />
    </Suspense>
  );
}
