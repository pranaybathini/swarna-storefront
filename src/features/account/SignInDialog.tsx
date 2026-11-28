"use client";
/** Mobile + OTP sign-in (ADR-0006). One dialog, two steps; demo builds show the code on screen. */
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { rpc } from "@/api/hooks";
import { maskPhone } from "@/core/domain/identity";
import { PERSONAS, type Persona } from "@/core/use-cases/auth";
import { errorText, Notice, TextInput } from "@/ui/form";
import { signIn, useSessionActions, useSignInState } from "./session";

export function SignInDialog() {
  const { open, reason } = useSignInState();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={() => signIn.close()}
      aria-labelledby="signin-title"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-xs bg-bg p-0 text-ink shadow-soft backdrop:bg-[rgb(26_22_18/0.45)]"
    >
      {open ? <Flow reason={reason} /> : null}
    </dialog>
  );
}

function Flow({ reason }: { reason?: string | undefined }) {
  const { refresh, persona } = useSessionActions();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [devCode, setDevCode] = useState<string>();
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const r = await rpc("auth.requestOtp", { phone });
      setDevCode(r.devCode);
      setWait(r.resendAfterSec);
      setStep("code");
      setCode("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const verify = async (c = code) => {
    setBusy(true);
    setError(undefined);
    try {
      await rpc("auth.verifyOtp", { phone, code: c });
      await refresh();
      signIn.close();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const asPersona = async (p: Persona) => {
    setBusy(true);
    try {
      await persona(p);
      signIn.close();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="signin-title" className="font-display text-h3">
            {step === "phone" ? "Sign in" : "Enter your code"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {step === "phone"
              ? (reason ?? "With your mobile number. New here? This creates your account.")
              : `We sent a 6-digit code to +91 ${maskPhone(phone)}.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => signIn.close()}
          className="-mt-1 -mr-2 grid size-10 shrink-0 place-items-center"
          aria-label="Close"
        >
          <X className="size-5" />
        </button>
      </div>

      {step === "phone" ? (
        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <TextInput
            label="Mobile number"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            pattern="[6-9][0-9]{9}"
            placeholder="98765 43210"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
            error={error}
            required
            autoFocus
          />
          <button
            type="submit"
            className="btn btn-primary mt-4 w-full"
            disabled={busy || phone.length !== 10}
          >
            {busy ? "Sending…" : "Send code"}
          </button>
          <p className="mt-3 text-xs text-muted">
            We use your number to sign you in and to send order and scheme updates. Never for
            marketing unless you say so.
          </p>
        </form>
      ) : (
        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
        >
          {devCode ? (
            <Notice className="mb-4">
              <span className="font-medium">Demo:</span> no SMS is sent. Your code is{" "}
              <span className="num font-medium tracking-[0.15em]">{devCode}</span>.{" "}
              <button
                type="button"
                className="link"
                onClick={() => (setCode(devCode), void verify(devCode))}
              >
                Use it
              </button>
            </Notice>
          ) : null}
          <TextInput
            label="6-digit code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(0, 6);
              setCode(v);
              if (v.length === 6) void verify(v);
            }}
            error={error}
            className="num [&_input]:tracking-[0.3em]"
            required
            autoFocus
          />
          <button
            type="submit"
            className="btn btn-primary mt-4 w-full"
            disabled={busy || code.length !== 6}
          >
            {busy ? "Checking…" : "Sign in"}
          </button>
          <div className="mt-3 flex justify-between text-sm">
            <button
              type="button"
              className="link text-muted"
              onClick={() => (setStep("phone"), setError(undefined))}
            >
              Change number
            </button>
            <button
              type="button"
              className="link text-muted disabled:no-underline disabled:opacity-60"
              disabled={wait > 0 || busy}
              onClick={() => void send()}
            >
              {wait > 0 ? <span className="num">Resend in {wait}s</span> : "Resend code"}
            </button>
          </div>
        </form>
      )}

      {step === "phone" ? (
        <div className="mt-6 border-t border-hairline pt-5">
          <p className="micro text-muted">Or explore the demo as</p>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {(Object.keys(PERSONAS) as Persona[]).map((p) => (
              <li key={p}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void asPersona(p)}
                  className="w-full rounded-xs border border-hairline px-3 py-2 text-left text-sm hover:border-ink"
                >
                  {PERSONAS[p].label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
