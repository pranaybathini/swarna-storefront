import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderView } from "@/features/checkout/OrderView";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

async function Inner({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderView id={id} />;
}

export default function OrderPage({ params }: PageProps<"/orders/[id]">) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <Inner params={params} />
    </Suspense>
  );
}
