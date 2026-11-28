"use client";
import { useId, useState } from "react";
import { ArrowUp } from "lucide-react";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A real form with real validation. In the demo the address stays in this browser. */
export function Newsletter() {
  const id = useId();
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = email.trim();
    if (!v) return setState({ tone: "error", text: "Enter your email address." });
    if (!EMAIL.test(v))
      return setState({
        tone: "error",
        text: "That email doesn't look complete. Check for a typo, like a missing dot.",
      });
    if (!consent)
      return setState({
        tone: "error",
        text: "Tick the box so we know you'd like to hear from us.",
      });
    try {
      window.localStorage.setItem(
        "swarna.newsletter.v1",
        JSON.stringify({ email: v, at: new Date().toISOString() }),
      );
    } catch {
      /* private mode: still confirm, nothing is sent anyway */
    }
    setState({
      tone: "ok",
      text: `Thank you. ${v} is on the list for new designs and the monthly rate letter. (Demo: nothing is sent.)`,
    });
    setEmail("");
    setConsent(false);
  };
  return (
    <form onSubmit={submit} noValidate aria-labelledby={`${id}-t`} className="lg:pl-12">
      <h3 id={`${id}-t`} className="font-display text-[1.5rem] leading-tight">
        The rate letter
      </h3>
      <p className="mt-2 max-w-[48ch] text-sm text-ivory/70">
        New designs, and once a month, what gold did and why. No offers that aren&apos;t real.
      </p>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <label htmlFor={`${id}-e`} className="sr-only">
          Email address
        </label>
        <input
          id={`${id}-e`}
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => (setEmail(e.target.value), state?.tone === "error" && setState(null))}
          placeholder="you@example.com"
          aria-invalid={state?.tone === "error" ? true : undefined}
          aria-describedby={state ? `${id}-s` : undefined}
          className="h-12 min-w-0 flex-1 rounded-xs border border-ivory/25 bg-transparent px-4 text-ivory placeholder:text-ivory/40 focus:border-champagne focus:outline-none aria-[invalid=true]:border-[#e08a7f]"
        />
        <button
          type="submit"
          className="h-12 rounded-xs bg-champagne px-6 font-medium text-kajal transition-colors hover:bg-ivory"
        >
          Subscribe
        </button>
      </div>
      <label className="mt-3 flex items-start gap-2.5 text-sm text-ivory/75">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 size-4 accent-[#d9bd7e]"
        />
        <span>Email me about new designs and rates. I can unsubscribe from any letter.</span>
      </label>
      <p
        id={`${id}-s`}
        role="status"
        aria-live="polite"
        className={
          state?.tone === "error" ? "mt-3 text-sm text-[#f0a79d]" : "mt-3 text-sm text-champagne"
        }
      >
        {state?.text}
      </p>
    </form>
  );
}

export function BackToTop() {
  return (
    <button
      type="button"
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        document.getElementById("main")?.focus({ preventScroll: true });
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-ivory/25 px-3 py-1.5 text-ivory/80 hover:border-ivory/60 hover:text-ivory"
    >
      Back to top <ArrowUp className="size-3.5" />
    </button>
  );
}
