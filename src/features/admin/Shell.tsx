"use client";
/**
 * The admin site (PRD I). Two sides, as the store runs them: the shop (orders, customers, the
 * day's rate board) and the schemes (members, collections, liability, plans). Staff see PII
 * masked; only the owner can reveal a field, and every reveal is audited.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { useRpc } from "@/api/hooks";
import { signIn, useMe, useSessionActions } from "@/features/account/session";
import { SignInDialog } from "@/features/account/SignInDialog";
import { cn } from "@/lib/cn";
import { Wordmark } from "@/ui/Logo";

const NAV: { group: string; items: { href: string; label: string; owner?: boolean }[] }[] = [
  {
    group: "Shop",
    items: [
      { href: "/admin", label: "Overview" },
      { href: "/admin/orders", label: "Orders" },
      { href: "/admin/customers", label: "Customers" },
      { href: "/admin/rates", label: "Rate board" },
    ],
  },
  {
    group: "Schemes",
    items: [
      { href: "/admin/schemes", label: "Members & collections" },
      { href: "/admin/schemes/plans", label: "Plans" },
    ],
  },
  {
    group: "Store",
    items: [
      { href: "/admin/audit", label: "Audit log", owner: true },
      { href: "/admin/settings", label: "Settings" },
    ],
  },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, loading } = useMe();
  const { signOut, persona } = useSessionActions();
  const pathname = usePathname();
  const router = useRouter();
  const settings = useRpc("settings.get", {}, { enabled: !!user && user.role !== "customer" });
  const offset = settings.data?.clockOffsetDays ?? 0;

  if (loading) return <div className="min-h-dvh" />;
  if (!user || user.role === "customer") {
    return (
      <div className="grid min-h-dvh place-items-center bg-surface px-4">
        <div className="w-full max-w-sm rounded-xs bg-bg p-8 shadow-soft">
          <Wordmark />
          <h1 className="mt-6 font-display text-h3">Staff sign-in</h1>
          <p className="mt-2 text-sm text-muted">
            {user
              ? "This account doesn't have staff access."
              : "Sign in with your registered staff mobile number."}
          </p>
          <button
            className="btn btn-primary mt-6 w-full"
            onClick={() =>
              signIn.open("Staff and owner accounts sign in with their mobile number.")
            }
          >
            Sign in
          </button>
          <div className="mt-6 border-t border-hairline pt-4 text-sm">
            <p className="text-muted">Demo:</p>
            <div className="mt-2 flex gap-2">
              <button className="btn btn-secondary flex-1" onClick={() => void persona("staff")}>
                As staff
              </button>
              <button className="btn btn-secondary flex-1" onClick={() => void persona("owner")}>
                As owner
              </button>
            </div>
          </div>
          <Link href="/" className="mt-6 block text-sm text-muted hover:text-ink">
            ← Back to the store
          </Link>
        </div>
        <SignInDialog />
      </div>
    );
  }
  const owner = user.role === "owner";
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="border-b border-hairline bg-surface lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between px-5 py-4 lg:block">
          <Link href="/admin" className="flex items-baseline gap-2">
            <Wordmark />
            <span className="micro text-muted">Admin</span>
          </Link>
        </div>
        <nav
          aria-label="Admin"
          className="flex gap-6 overflow-x-auto px-5 pb-3 lg:block lg:space-y-6 lg:pb-0"
        >
          {NAV.map((g) => (
            <div key={g.group} className="shrink-0">
              <p className="micro mb-1 hidden text-muted lg:block">{g.group}</p>
              <ul className="flex gap-1 lg:block">
                {g.items
                  .filter((i) => !i.owner || owner)
                  .map((i) => {
                    const on = pathname === i.href;
                    return (
                      <li key={i.href}>
                        <Link
                          href={i.href}
                          aria-current={on ? "page" : undefined}
                          className={cn(
                            "block rounded-xs px-2 py-1.5 text-sm whitespace-nowrap",
                            on ? "bg-ink text-bg" : "text-muted hover:text-ink",
                          )}
                        >
                          {i.label}
                        </Link>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="flex flex-wrap items-center justify-end gap-x-5 gap-y-2 border-b border-hairline px-5 py-3 text-sm sm:px-8">
          {offset ? (
            <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-accent-text">
              Demo clock +{offset} days
            </span>
          ) : null}
          <Link href="/" className="flex items-center gap-1 text-muted hover:text-ink">
            View store <ExternalLink className="size-3.5" />
          </Link>
          <span>
            {user.name ?? user.phone}{" "}
            <span className="text-muted">· {owner ? "Owner" : "Staff"}</span>
          </span>
          <button
            className="link text-muted"
            onClick={async () => (await signOut(), router.push("/admin"))}
          >
            Sign out
          </button>
        </header>
        <main className="px-5 py-8 sm:px-8">{children}</main>
      </div>
      <SignInDialog />
    </div>
  );
}

export function PageHead({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-display-l leading-none">{title}</h1>
        {sub ? <p className="mt-2 text-muted">{sub}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Stat({
  k,
  v,
  sub,
  tone,
}: {
  k: string;
  v: ReactNode;
  sub?: ReactNode;
  tone?: "warn" | "good";
}) {
  return (
    <div className="bg-bg p-5">
      <dt className="text-sm text-muted">{k}</dt>
      <dd
        className={cn(
          "num mt-1 text-[1.75rem] leading-tight font-medium tracking-[-0.01em]",
          tone === "warn" && "text-kumkum",
          tone === "good" && "text-panna",
        )}
      >
        {v}
      </dd>
      {sub ? <dd className="num mt-1 text-sm text-muted">{sub}</dd> : null}
    </div>
  );
}

export const Stats = ({ children, cols = 4 }: { children: ReactNode; cols?: number }) => (
  <dl
    className={cn(
      "grid gap-px overflow-hidden rounded-xs border border-hairline bg-hairline sm:grid-cols-2",
      cols === 3
        ? "lg:grid-cols-3"
        : cols === 6
          ? "lg:grid-cols-3 xl:grid-cols-6"
          : "lg:grid-cols-4",
    )}
  >
    {children}
  </dl>
);

export function Table({
  head,
  children,
  min = "40rem",
}: {
  head: (string | { label: string; right?: boolean })[];
  children: ReactNode;
  min?: string;
}) {
  return (
    <div className="overflow-x-auto rounded-xs border border-hairline">
      <table className="w-full text-sm" style={{ minWidth: min }}>
        <thead className="bg-surface text-left text-muted">
          <tr>
            {head.map((h) => {
              const l = typeof h === "string" ? h : h.label;
              return (
                <th
                  key={l}
                  className={cn(
                    "px-4 py-2.5 font-normal",
                    typeof h !== "string" && h.right && "text-right",
                  )}
                >
                  {l}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">{children}</tbody>
      </table>
    </div>
  );
}
