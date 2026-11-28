"use client";
/**
 * Payment method and instrument. The gateway is a mock (ADR-0007 pending; blog post 6 swaps in a
 * real one), so the demo spells out which inputs succeed, fail or stay pending.
 */
import { useState } from "react";
import { cn } from "@/lib/cn";
import { TextInput } from "@/ui/form";

export type PayMethod = "upi" | "card" | "netbanking";
export interface PayChoice {
  method: PayMethod;
  instrument: string;
}

const BANKS = ["HDFC", "ICICI", "SBI", "Axis", "Kotak"];

export function PaymentPicker({
  value,
  onChange,
}: {
  value: PayChoice;
  onChange: (v: PayChoice) => void;
}) {
  const [card, setCard] = useState({ number: "", exp: "", cvv: "" });
  const tabs: [PayMethod, string][] = [
    ["upi", "UPI"],
    ["card", "Card"],
    ["netbanking", "Net banking"],
  ];
  return (
    <div>
      <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-3 gap-2">
        {tabs.map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={value.method === m}
            onClick={() =>
              onChange({
                method: m,
                instrument: m === "upi" ? "success@swarna" : m === "card" ? card.number : "HDFC",
              })
            }
            className={cn(
              "min-h-11 rounded-xs border px-3 text-sm",
              value.method === m
                ? "border-ink bg-ink text-bg"
                : "border-hairline-strong hover:border-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-4">
        {value.method === "upi" ? (
          <>
            <TextInput
              label="UPI ID"
              autoComplete="off"
              value={value.instrument}
              onChange={(e) => onChange({ ...value, instrument: e.target.value.trim() })}
              placeholder="name@bank"
            />
            <p className="mt-2 text-sm text-muted">
              Demo: <code className="num">success@swarna</code> pays,{" "}
              <code className="num">failure@swarna</code> is declined,{" "}
              <code className="num">pending@swarna</code> waits for the bank.
            </p>
          </>
        ) : value.method === "card" ? (
          <>
            <div className="grid grid-cols-[1fr_6rem_5rem] gap-3">
              <TextInput
                label="Card number"
                inputMode="numeric"
                autoComplete="cc-number"
                value={card.number}
                onChange={(e) => {
                  const n = e.target.value
                    .replace(/\D/g, "")
                    .slice(0, 16)
                    .replace(/(\d{4})(?=\d)/g, "$1 ");
                  setCard({ ...card, number: n });
                  onChange({ ...value, instrument: n });
                }}
                placeholder="4111 1111 1111 1111"
              />
              <TextInput
                label="Expiry"
                autoComplete="cc-exp"
                placeholder="MM/YY"
                maxLength={5}
                value={card.exp}
                onChange={(e) => setCard({ ...card, exp: e.target.value })}
              />
              <TextInput
                label="CVV"
                autoComplete="cc-csc"
                inputMode="numeric"
                maxLength={4}
                value={card.cvv}
                onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, "") })}
              />
            </div>
            <p className="mt-2 text-sm text-muted">
              Demo: any card pays; one ending 0002 is declined. Nothing is charged, and card details
              never leave this page.
            </p>
          </>
        ) : (
          <>
            <div role="radiogroup" aria-label="Bank" className="flex flex-wrap gap-2">
              {[...BANKS, "FAIL"].map((b) => (
                <button
                  key={b}
                  type="button"
                  role="radio"
                  aria-checked={value.instrument === b}
                  onClick={() => onChange({ ...value, instrument: b })}
                  className={cn(
                    "min-h-11 rounded-xs border px-3 text-sm",
                    value.instrument === b ? "border-ink" : "border-hairline",
                  )}
                >
                  {b === "FAIL" ? "Demo: failing bank" : b}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export const payReady = (p: PayChoice) =>
  p.method === "card" ? p.instrument.replace(/\s/g, "").length >= 12 : p.instrument.length >= 2;
