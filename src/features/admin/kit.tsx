"use client";
/**
 * The Counter kit: the ops register's primitives (docs/07 §3). Dense, sans-led, precise.
 * Tables are the workhorse: 36px rows, sticky headers, tabular figures, right-aligned money.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export function PageHead({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[1.375rem] leading-tight font-semibold tracking-[-0.01em]">{title}</h1>
        {sub ? <p className="mt-1 text-[0.8125rem] text-muted">{sub}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** A row of figures that belong together. Not a hero metric: same weight, one line each. */
export function Figures({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn("grid grid-cols-2 overflow-hidden rounded-[3px] border border-hairline bg-bg sm:grid-cols-3 xl:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]", className)}>{children}</dl>;
}
export function Figure({ k, v, sub, tone, href }: { k: string; v: ReactNode; sub?: ReactNode; tone?: "warn" | "good" | "bad" | undefined; href?: string }) {
  const body = (
    <>
      <dt className="text-[0.75rem] text-muted">{k}</dt>
      <dd className={cn("num mt-0.5 text-[1.125rem] leading-snug font-semibold", tone === "warn" && "text-warn", tone === "good" && "text-panna", tone === "bad" && "text-kumkum")}>{v}</dd>
      {sub ? <dd className="num text-[0.75rem] text-muted">{sub}</dd> : null}
    </>
  );
  return (
    <div className="-mt-px -ml-px border-t border-l border-hairline px-4 py-3">
      {href ? <a href={href} className="block hover:[&_dd:first-of-type]:underline">{body}</a> : body}
    </div>
  );
}

export function Panel({ title, actions, children, className, flush }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={cn("rounded-[3px] border border-hairline bg-bg", className)}>
      {title ? (
        <header className="flex min-h-11 items-center justify-between gap-3 border-b border-hairline px-4">
          <h2 className="text-[0.875rem] font-semibold">{title}</h2>
          {actions}
        </header>
      ) : null}
      <div className={flush ? "" : "p-4"}>{children}</div>
    </section>
  );
}

type Col = string | { label: string; right?: boolean; className?: string };
export function DataTable({ cols, children, min = "40rem", empty, className }: { cols: Col[]; children: ReactNode; min?: string; empty?: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-[3px] border border-hairline bg-bg", className)}>
      <table className="w-full border-collapse text-[0.8125rem]" style={{ minWidth: min }}>
        <thead className="sticky top-0 z-[1] bg-surface text-left text-[0.75rem] text-muted">
          <tr>
            {cols.map((c, i) => {
              const l = typeof c === "string" ? c : c.label;
              return (
                <th key={`${l}-${i}`} scope="col" className={cn("h-9 border-b border-hairline px-3 font-medium whitespace-nowrap", typeof c !== "string" && c.right && "text-right", typeof c !== "string" && c.className)}>
                  {l}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-hairline [&>tr:last-child]:border-0 [&_td]:h-9 [&_td]:px-3 [&_td]:py-1.5">{children}</tbody>
      </table>
      {empty}
    </div>
  );
}
export const Empty = ({ children }: { children: ReactNode }) => <p className="px-4 py-10 text-center text-[0.8125rem] text-muted">{children}</p>;

/** A clickable table row that is also keyboard reachable. */
export function RowButton({ onOpen, selected, children, className }: { onOpen: () => void; selected?: boolean; children: ReactNode; className?: string }) {
  return (
    <tr
      tabIndex={0}
      aria-selected={selected}
      onClick={onOpen}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen())}
      className={cn("cursor-pointer outline-none hover:bg-surface/70 focus-visible:bg-surface aria-selected:bg-surface", className)}
    >
      {children}
    </tr>
  );
}

const TONES = {
  neutral: "border-hairline-strong text-muted",
  info: "border-info/35 bg-info/[0.06] text-info",
  good: "border-panna/35 bg-panna/[0.06] text-panna",
  warn: "border-warn/40 bg-warn/[0.07] text-warn",
  bad: "border-kumkum/35 bg-kumkum/[0.06] text-kumkum",
  ink: "border-ink bg-ink text-bg",
} as const;
export type Tone = keyof typeof TONES;
export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex h-5 items-center rounded-[3px] border px-1.5 text-[0.6875rem] font-medium whitespace-nowrap", TONES[tone], className)}>{children}</span>;
}

/** Segmented filter. Counts make the filter itself a summary. */
export function Segments<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-[3px] border border-hairline bg-bg p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("flex h-7 items-center gap-1.5 rounded-[2px] px-2.5 text-[0.8125rem] whitespace-nowrap transition-colors", value === o.value ? "bg-ink text-bg" : "text-muted hover:text-ink")}
        >
          {o.label}
          {o.count !== undefined ? <span className={cn("num text-[0.6875rem]", value === o.value ? "text-bg/70" : "text-muted/80")}>{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className={cn("h-8 w-full rounded-[3px] border border-hairline-strong bg-bg px-2.5 text-[0.8125rem] placeholder:text-muted/80 focus:border-ink focus:outline-none sm:w-64", className)}
    />
  );
}

/** Side sheet on a native <dialog>: focus is trapped and Esc closes, for free. */
export function Sheet({ open, onClose, title, sub, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; sub?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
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
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={cn(
        "sheet m-0 ml-auto h-dvh max-h-none w-full max-w-none bg-bg p-0 text-ink shadow-soft backdrop:bg-kajal/30",
        wide ? "sm:w-[44rem]" : "sm:w-[32rem]",
      )}
    >
      {open ? (
        <div className="flex h-full flex-col">
          <header className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-4">
            <div className="min-w-0">
              <h2 className="text-[1.0625rem] font-semibold">{title}</h2>
              {sub ? <p className="mt-0.5 text-[0.8125rem] text-muted">{sub}</p> : null}
            </div>
            <button onClick={onClose} className="-mr-1 grid size-8 shrink-0 place-items-center rounded-[3px] text-muted hover:bg-surface hover:text-ink" aria-label="Close">
              <X className="size-4" />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer ? <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-hairline px-5 py-3">{footer}</footer> : null}
        </div>
      ) : null}
    </dialog>
  );
}

export const Skeleton = ({ h = "h-64" }: { h?: string }) => <div className={cn("animate-pulse rounded-[3px] bg-surface-deep/60", h)} aria-busy aria-label="Loading" />;

/** Key–value list for sheets and summaries. */
export function Facts({ rows, className }: { rows: [ReactNode, ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-4 gap-y-1.5 text-[0.8125rem]", className)}>
      {rows.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="num min-w-0">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export const day = (iso: string, time = false) =>
  new Date(iso.length === 10 ? `${iso}T00:00:00+05:30` : iso).toLocaleString("en-IN", { day: "numeric", month: "short", ...(time ? { hour: "numeric", minute: "2-digit" } : {}), timeZone: "Asia/Kolkata" });

export const ago = (iso: string, now: number) => {
  const m = Math.round((now - Date.parse(iso)) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
};

export const btn = {
  primary: "inline-flex h-8 items-center justify-center gap-1.5 rounded-[3px] bg-ink px-3 text-[0.8125rem] font-medium text-bg hover:bg-ink/85 disabled:opacity-45",
  secondary: "inline-flex h-8 items-center justify-center gap-1.5 rounded-[3px] border border-hairline-strong bg-bg px-3 text-[0.8125rem] font-medium hover:border-ink disabled:opacity-45",
  ghost: "inline-flex h-8 items-center justify-center gap-1.5 rounded-[3px] px-2 text-[0.8125rem] text-muted hover:bg-surface hover:text-ink disabled:opacity-45",
  danger: "inline-flex h-8 items-center justify-center gap-1.5 rounded-[3px] border border-kumkum/40 px-3 text-[0.8125rem] font-medium text-kumkum hover:bg-kumkum/5 disabled:opacity-45",
};

export const input = "h-8 w-full rounded-[3px] border border-hairline-strong bg-bg px-2.5 text-[0.8125rem] placeholder:text-muted/70 focus:border-ink focus:outline-none aria-[invalid=true]:border-kumkum";

export function Labeled({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string | undefined; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-1 block text-[0.75rem] font-medium text-muted">{label}</span>
      {children}
      {hint && !error ? <span className="mt-1 block text-[0.75rem] text-muted">{hint}</span> : null}
      {error ? <span className="mt-1 block text-[0.75rem] text-kumkum">{error}</span> : null}
    </label>
  );
}
