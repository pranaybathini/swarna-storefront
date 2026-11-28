"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { PERSONAS, type Persona } from "@/core/use-cases/auth";
import { useMe, useSessionActions } from "@/features/account/session";
import { isBrowserMode } from "@/lib/env";
import { cn } from "@/lib/cn";

/**
 * J1: the demo is always labelled, but quietly: one "Demo store" control at the end of the rate
 * bar. It opens a small panel that says what is fictional and lets you see the store as anyone.
 */
export function DemoControls() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { user } = useMe();
  const { persona, signOut } = useSessionActions();
  const current = (Object.keys(PERSONAS) as Persona[]).find(
    (p) => PERSONAS[p].phone === user?.phone,
  );

  const [at, setAt] = useState({ top: 0, right: 0 });
  useEffect(() => {
    if (!open) return;
    const r = box.current?.getBoundingClientRect();
    if (r) setAt({ top: r.bottom + 8, right: Math.max(16, window.innerWidth - r.right) });
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="demo-panel"
        className="flex h-6 items-center gap-1.5 rounded-full border border-hairline-strong px-2.5 text-[0.6875rem] font-medium tracking-[0.12em] text-muted uppercase transition-colors hover:border-accent hover:text-ink"
      >
        <span aria-hidden className="size-1.5 rounded-full bg-accent" />
        Demo store
        <ChevronDown
          className={cn("size-3 transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>
      {open ? (
        <div
          id="demo-panel"
          role="region"
          aria-label="About this demo"
          style={{ top: at.top, right: at.right }}
          className="pop-in fixed z-50 w-[min(20rem,calc(100vw-2rem))] rounded-xs border border-hairline bg-bg p-4 text-sm text-ink shadow-soft"
        >
          <p className="leading-relaxed">
            <span className="font-medium">Swarna is fictional.</span> Rates are simulated
            {isBrowserMode ? ", and everything you do stays in this browser" : ""}.
          </p>
          <label className="mt-4 block">
            <span className="text-[0.6875rem] tracking-[0.14em] text-muted uppercase">
              View the store as
            </span>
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
              className="mt-1.5 h-10 w-full rounded-xs border border-hairline-strong bg-bg px-2 text-ink"
            >
              <option value="guest">Guest</option>
              {(Object.keys(PERSONAS) as Persona[]).map((p) => (
                <option key={p} value={p}>
                  {PERSONAS[p].label}
                </option>
              ))}
              {user && !current ? <option value="you">You</option> : null}
            </select>
          </label>
          <div className="mt-4 flex items-center justify-between gap-4 border-t border-hairline pt-3">
            {isBrowserMode ? (
              <button
                className="link text-muted hover:text-ink disabled:opacity-60"
                disabled={busy}
                onClick={async () => {
                  if (
                    !window.confirm(
                      "Reset the demo? This clears your bag, orders and schemes stored in this browser.",
                    )
                  )
                    return;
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
            ) : (
              <span />
            )}
            <a
              className="link text-muted hover:text-ink"
              href="https://github.com/"
              rel="noreferrer"
            >
              Source &amp; docs
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
