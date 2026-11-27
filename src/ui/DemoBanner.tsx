"use client";
import { useState } from "react";
import { isBrowserMode } from "@/lib/env";

/** J1: a persistent, honest banner in the zero-backend demo. */
export function DemoBanner() {
  const [busy, setBusy] = useState(false);
  if (!isBrowserMode) return null;
  return (
    <div className="bg-ink text-[0.8125rem] text-bg">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:px-6">
        <p>
          <span className="font-medium">Demo store.</span> Swarna is fictional, rates are simulated, and your data stays in this browser.
        </p>
        <button
          className="link text-bg/80 hover:text-bg disabled:opacity-60"
          disabled={busy}
          onClick={async () => {
            if (!window.confirm("Reset the demo? This clears your bag and any changes stored in this browser.")) return;
            setBusy(true);
            const { resetDemo } = await import("@/api/local-transport");
            await resetDemo();
            try {
              window.localStorage.removeItem("swarna.bag.v1");
            } catch {}
            window.location.reload();
          }}
        >
          Reset demo
        </button>
        <a className="link ml-auto text-bg/80 hover:text-bg" href="https://github.com/" rel="noreferrer">
          Source &amp; docs
        </a>
      </div>
    </div>
  );
}
