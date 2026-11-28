"use client";
/** Form primitives (Operate surfaces): a visible label, a hint, an error tied to the input. */
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { DomainException, type DomainError } from "@/core/domain/result";
import { cn } from "@/lib/cn";

const control =
  "h-11 w-full rounded-xs border border-hairline-strong bg-bg px-3 text-[0.9375rem] placeholder:text-muted/70 focus:border-ink focus:outline-none aria-[invalid=true]:border-kumkum";

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
  children: (p: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const desc = [hint ? `${id}-h` : "", error ? `${id}-e` : ""].filter(Boolean).join(" ");
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children({
        id,
        ...(desc ? { "aria-describedby": desc } : {}),
        ...(error ? { "aria-invalid": true } : {}),
      })}
      {hint ? (
        <p id={`${id}-h`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-e`} className="mt-1 text-sm text-kumkum">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function TextInput({
  label,
  hint,
  error,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
}) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(a) => <input {...a} {...rest} className={control} />}
    </Field>
  );
}

export function SelectInput({
  label,
  hint,
  error,
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
}) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(a) => (
        <select
          {...a}
          {...rest}
          className={cn(
            control,
            "appearance-none bg-[length:12px] bg-[right_0.75rem_center] bg-no-repeat pr-8",
          )}
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2 4l4 4 4-4' fill='none' stroke='%236b6259' stroke-width='1.5'/%3E%3C/svg%3E\")",
          }}
        >
          {children}
        </select>
      )}
    </Field>
  );
}

/** Turn a failed call into one plain sentence for the person in front of the screen. */
export function errorText(e: unknown): string {
  const d: DomainError | undefined = e instanceof DomainException ? e.error : undefined;
  if (!d) return "Something went wrong on our side. Please try again.";
  switch (d.code) {
    case "VALIDATION":
      return d.issues.map((i) => i.replace(/^[\w.]+: /, "")).join(" ");
    case "CONFLICT":
    case "FORBIDDEN":
      return d.reason;
    case "UNAUTHENTICATED":
      return "Please sign in first.";
    case "KYC_REQUIRED":
      return "We need a few details before you can join a scheme.";
    case "PAN_REQUIRED":
      return "Purchases of ₹2 lakh or more need your PAN.";
    case "PRICE_CHANGED":
      return "The price moved while you were deciding. Please review the new total.";
    case "QUOTE_EXPIRED":
      return "Your held price has expired. We've updated it to today's rate.";
    case "OUT_OF_STOCK":
      return "One of the pieces just sold out.";
    case "NOT_FOUND":
      return `We couldn't find that ${d.entity}.`;
    default:
      return "That didn't work. Please try again.";
  }
}

/** Field-level messages from a VALIDATION error, keyed by the first path segment. */
export function fieldErrors(e: unknown): Record<string, string> {
  if (!(e instanceof DomainException) || e.error.code !== "VALIDATION") return {};
  const out: Record<string, string> = {};
  for (const i of e.error.issues) {
    const m = /^([\w.]+): (.*)$/.exec(i);
    if (m) out[m[1]!.split(".")[0]!] ??= m[2]!;
  }
  return out;
}

export function Notice({
  tone = "info",
  children,
  className,
}: {
  tone?: "info" | "error" | "success";
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-xs border px-4 py-3 text-sm",
        tone === "error"
          ? "border-kumkum/40 bg-kumkum/5 text-kumkum"
          : tone === "success"
            ? "border-panna/40 bg-panna/5"
            : "border-hairline-strong bg-surface",
        className,
      )}
    >
      {children}
    </div>
  );
}
