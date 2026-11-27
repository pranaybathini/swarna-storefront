import { Suspense } from "react";
import { RateStrip } from "@/features/rates/RateStrip";
import { BagDrawer } from "@/features/bag/BagDrawer";
import { serverCall } from "@/server/data";
import { DemoBanner } from "@/ui/DemoBanner";
import { Footer } from "@/ui/Footer";
import { Header } from "@/ui/Header";

async function Rates() {
  const r = await serverCall("rates.current", {});
  return <RateStrip initial={r.ok ? r.value : undefined} />;
}

export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-bg focus:px-4 focus:py-2">
        Skip to content
      </a>
      <DemoBanner />
      <Suspense fallback={<div className="h-9 border-b border-hairline bg-surface" aria-hidden />}>
        <Rates />
      </Suspense>
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <BagDrawer />
    </>
  );
}
