"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, Search, ShoppingBag, X } from "lucide-react";
import { bag, useBag } from "@/features/bag/store";
import { cn } from "@/lib/cn";
import { Wordmark } from "./Logo";

const NAV = [
  { href: "/jewellery/rings", label: "Rings" },
  { href: "/jewellery/earrings", label: "Earrings" },
  { href: "/jewellery/necklaces", label: "Necklaces" },
  { href: "/jewellery/bangles", label: "Bangles" },
  { href: "/jewellery/mangalsutra", label: "Mangalsutra" },
  { href: "/jewellery/coins", label: "Coins" },
  { href: "/jewellery", label: "All jewellery" },
  { href: "/rates", label: "Today's rates" },
];

function SearchBox({ onDone }: { onDone?: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const v = q.trim();
        if (!v) return;
        router.push(`/jewellery?q=${encodeURIComponent(v)}`);
        onDone?.();
      }}
      className="relative"
    >
      <label htmlFor="site-search" className="sr-only">Search jewellery</label>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        id="site-search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search rings, 22K, polki…"
        className="h-10 w-full rounded-xs border border-hairline bg-bg pr-3 pl-9 text-sm placeholder:text-muted focus:border-ink focus:outline-none lg:w-56"
      />
    </form>
  );
}

export function Header() {
  const { count } = useBag();
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = menuRef.current;
    if (!d) return;
    if (menu && !d.open) d.showModal();
    if (!menu && d.open) d.close();
  }, [menu]);
  // Close the menu on navigation (state adjusted during render, not in an effect).
  const [path, setPath] = useState(pathname);
  if (path !== pathname) {
    setPath(pathname);
    setMenu(false);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-bg/95 backdrop-blur-[6px]">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-6 px-4 sm:px-6">
        <button className="-ml-2 grid size-10 place-items-center lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu">
          <Menu className="size-5" />
        </button>
        <Link href="/" aria-label="Swarna home" className="shrink-0">
          <Wordmark />
        </Link>
        <nav aria-label="Primary" className="hidden flex-1 lg:block">
          <ul className="flex items-center justify-center gap-6 text-[0.9375rem]">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  aria-current={pathname === n.href ? "page" : undefined}
                  className={cn("py-2 text-muted transition-colors hover:text-ink", pathname === n.href && "text-ink underline decoration-accent underline-offset-8")}
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <div className="hidden md:block">
            <SearchBox />
          </div>
          <button onClick={() => bag.setOpen(true)} className="relative grid size-10 place-items-center rounded-xs hover:bg-surface" aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`}>
            <ShoppingBag className="size-5" strokeWidth={1.5} />
            {count > 0 ? (
              <span className="num absolute top-1 right-0.5 grid min-w-4 place-items-center rounded-full bg-ink px-1 text-[0.625rem] leading-4 text-bg">{count}</span>
            ) : null}
          </button>
        </div>
      </div>
      <dialog
        ref={menuRef}
        onClose={() => setMenu(false)}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(22rem,88vw)] bg-bg text-ink backdrop:bg-[rgb(26_22_18/0.35)]"
        aria-label="Menu"
      >
        <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
          <Wordmark />
          <button onClick={() => setMenu(false)} className="grid size-10 place-items-center" aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>
        <div className="p-4">
          <SearchBox onDone={() => setMenu(false)} />
          <ul className="mt-4">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="block border-b border-hairline py-3.5 text-body-l">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </header>
  );
}
