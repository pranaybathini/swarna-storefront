"use client";
import { useState } from "react";
import { PERSONAS, type Persona } from "@/core/use-cases/auth";
import { useMe, useSessionActions } from "@/features/account/session";
import { isBrowserMode } from "@/lib/env";

/** J1: a persistent, honest banner in the demo, with a switch to see the store as anyone. */
export function DemoBanner() {
  const [busy, setBusy] = useState(false);
  const { user } = useMe();
  const { persona, signOut } = useSessionActions();
  const current = (Object.keys(PERSONAS) as Persona[]).find((p) => PERSONAS[p].phone === user?.phone);
  return (
    <div className="bg-ink text-[0.8125rem] text-bg">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:px-6">
        <p>
          <span className="font-medium">Demo store.</span> Swarna is fictional, rates are simulated{isBrowserMode ? ", and your data stays in this browser" : ""}.
        </p>
        <label className="flex items-center gap-1.5">
          <span className="text-bg/70">View as</span>
          <select
            value={user ? (current ?? "you") : "guest"}
            disabled={busy}
            onChange={async (e) => {
              setBusy(true);
              const v = e.target.value;
              if (v === "guest") await signOut();
              else if (v !== "you") await persona(v as Persona);
              setBusy(false);
            }}
            className="rounded-xs border border-bg/25 bg-transparent px-1.5 py-0.5 text-bg [&>option]:text-ink"
          >
            <option value="guest">Guest</option>
            {(Object.keys(PERSONAS) as Persona[]).map((p) => (
              <option key={p} value={p}>{PERSONAS[p].label}</option>
            ))}
            {user && !current ? <option value="you">You</option> : null}
          </select>
        </label>
        {isBrowserMode ? (
          <button
            className="link text-bg/80 hover:text-bg disabled:opacity-60"
            disabled={busy}
            onClick={async () => {
              if (!window.confirm("Reset the demo? This clears your bag, orders and schemes stored in this browser.")) return;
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
        ) : null}
        <a className="link ml-auto text-bg/80 hover:text-bg" href="https://github.com/" rel="noreferrer">
          Source &amp; docs
        </a>
      </div>
    </div>
  );
}
