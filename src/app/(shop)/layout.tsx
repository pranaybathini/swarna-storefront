import { Suspense } from "react";
import { RateStrip } from "@/features/rates/RateStrip";
import { BagDrawer } from "@/features/bag/BagDrawer";
import { SignInDialog } from "@/features/account/SignInDialog";
import { QuickView } from "@/features/catalog/QuickView";
import { serverCall } from "@/server/data";
import { DemoControls } from "@/ui/DemoBanner";
import { Footer } from "@/ui/Footer";
import { Header } from "@/ui/Header";

async function Rates() {
  const r = await serverCall("rates.current", {});
  return <RateStrip initial={r.ok ? r.value : undefined} trailing={<DemoControls />} />;
}

export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-bg focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <Suspense fallback={<RateStrip trailing={<DemoControls />} />}>
        <Rates />
      </Suspense>
      {/* The header reads the path; on per-visitor routes that has to stream. */}
      <Suspense
        fallback={
          <div className="sticky top-0 z-40 h-16 border-b border-hairline bg-bg" aria-hidden />
        }
      >
        <Header />
      </Suspense>
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <Footer />
      <BagDrawer />
      <SignInDialog />
      <QuickView />
    </>
  );
}
