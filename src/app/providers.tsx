"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { isBrowserMode } from "@/lib/env";
import { DomainException } from "@/core/domain/result";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: true,
            // Domain errors (not found, validation) are answers, not outages: don't retry them.
            retry: (n, e) => !(e instanceof DomainException) && n < 2,
          },
        },
      }),
  );
  // Browser mode: fetch today's live metal rates (once a day), then re-price everything on screen.
  useEffect(() => {
    if (!isBrowserMode) return;
    let stop = () => {};
    void import("@/adapters/market/live").then(({ liveRates, refreshLiveRates }) => {
      stop = liveRates.subscribe(() => void client.invalidateQueries());
      void refreshLiveRates();
    });
    return () => stop();
  }, [client]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
