"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Heart, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { signIn, useMe } from "@/features/account/session";
import { bag, useBag } from "@/features/bag/store";
import { useShelf, wishlist } from "@/features/shelf/store";
import { cn } from "@/lib/cn";
import { SearchOverlay } from "@/features/search/SearchOverlay";
import { Wordmark } from "./Logo";

const NAV: { href: string; label: string }[] = [
  { href: "/women", label: "Women" },
  { href: "/men", label: "Men" },
  { href: "/collections", label: "Collections" },
  { href: "/jewellery?occasion=wedding", label: "Bridal" },
  { href: "/schemes", label: "Gold savings" },
  { href: "/rates", label: "Rates" },
];

const MORE: { href: string; label: string }[] = [
  { href: "/jewellery", label: "All jewellery" },
  { href: "/help/craftsmanship", label: "Craftsmanship" },
];

const CATEGORIES: [string, string][] = [
  ["Rings", "/jewellery/rings"],
  ["Earrings", "/jewellery/earrings"],
  ["Necklaces", "/jewellery/necklaces"],
  ["Pendants", "/jewellery/pendants"],
  ["Chains", "/jewellery/chains"],
  ["Bangles", "/jewellery/bangles"],
  ["Bracelets", "/jewellery/bracelets"],
  ["Mangalsutra", "/jewellery/mangalsutra"],
  ["Coins", "/jewellery/coins"],
];

function AccountButton() {
  const { user } = useMe();
  const cls =
    "flex h-10 items-center gap-2 rounded-full px-2 text-sm text-muted transition-colors hover:text-ink";
  if (!user)
    return (
      <button onClick={() => signIn.open()} className={cls}>
        <User className="size-[1.15rem]" strokeWidth={1.4} aria-hidden />
        <span className="sr-only">Sign in</span>
      </button>
    );
  const first = (user.kyc?.fullName ?? user.name ?? "").split(" ")[0] || "Account";
  return (
    <Link
      href={user.role !== "customer" ? "/admin" : "/account"}
      className={cls}
      aria-label={`Your account, ${first}`}
    >
      <span
        aria-hidden
        className="grid size-7 place-items-center rounded-full bg-ink text-[0.75rem] font-medium text-bg"
      >
        {first[0]}
      </span>
      <span className="hidden max-w-24 truncate xl:inline">
        {user.role !== "customer" ? "Admin" : first}
      </span>
    </Link>
  );
}

export function Header() {
  const { count } = useBag();
  const saved = useShelf(wishlist).length;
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

  const [searching, setSearching] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        !!t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const here = (href: string) =>
    href.includes("?") ? false : pathname === href || pathname.startsWith(`${href}/`);
  const icon =
    "relative grid size-10 place-items-center rounded-full text-muted transition-colors hover:text-ink";
  const badge =
    "num absolute top-1 right-0.5 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.625rem] leading-4 font-medium text-kajal";

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-bg/90 backdrop-blur-md">
      <div className="mx-auto grid h-16 max-w-[1320px] grid-cols-[auto_1fr_auto] items-center gap-6 px-4 sm:px-6">
        <div className="flex items-center gap-1">
          <button
            className="-ml-2 grid size-10 place-items-center lg:hidden"
            onClick={() => setMenu(true)}
            aria-label="Open menu"
          >
            <Menu className="size-5" strokeWidth={1.5} />
          </button>
          <Link href="/" aria-label="Swarna home" className="shrink-0">
            <Wordmark tagline />
          </Link>
        </div>
        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center justify-center gap-7 text-[0.75rem] font-medium tracking-[0.16em] whitespace-nowrap uppercase xl:gap-9">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  aria-current={here(n.href) ? "page" : undefined}
                  className={cn(
                    "nav-link relative py-2 text-muted transition-colors hover:text-ink",
                    here(n.href) && "text-ink",
                  )}
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center justify-end gap-0.5">
          <button
            onClick={() => setSearching(true)}
            className="group flex h-10 items-center gap-2 rounded-full px-2 text-muted transition-colors hover:text-ink"
            aria-label="Search"
            aria-keyshortcuts="/ Meta+K"
          >
            <Search className="size-[1.15rem]" strokeWidth={1.4} />
            <span className="hidden text-[0.75rem] font-medium tracking-[0.16em] uppercase xl:inline">
              Search
            </span>
          </button>
          <AccountButton />
          <Link
            href="/wishlist"
            className={cn(icon, "hidden sm:grid")}
            aria-label={`Wishlist, ${saved} ${saved === 1 ? "piece" : "pieces"}`}
          >
            <Heart className="size-[1.15rem]" strokeWidth={1.4} />
            {saved > 0 ? <span className={badge}>{saved}</span> : null}
          </Link>
          <button
            onClick={() => bag.setOpen(true)}
            className={icon}
            aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`}
          >
            <ShoppingBag className="size-[1.15rem]" strokeWidth={1.4} />
            {count > 0 ? <span className={badge}>{count}</span> : null}
          </button>
        </div>
      </div>
      <SearchOverlay open={searching} onClose={() => setSearching(false)} />
      <dialog
        ref={menuRef}
        onClose={() => setMenu(false)}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(22rem,88vw)] bg-bg text-ink backdrop:bg-[rgb(26_22_18/0.35)]"
        aria-label="Menu"
      >
        <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
          <Wordmark />
          <button
            onClick={() => setMenu(false)}
            className="grid size-10 place-items-center"
            aria-label="Close menu"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="p-4">
          <button
            onClick={() => {
              setMenu(false);
              setSearching(true);
            }}
            className="flex h-11 w-full items-center gap-3 rounded-full border border-hairline-strong px-4 text-left text-muted"
          >
            <Search className="size-4" /> Search rings, 22K, polki…
          </button>
          <ul className="mt-5 grid grid-cols-3 gap-2 text-sm">
            {CATEGORIES.map(([l, h]) => (
              <li key={h}>
                <Link
                  href={h}
                  className="block rounded-xs border border-hairline px-2 py-2.5 text-center hover:border-ink"
                >
                  {l}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="mt-4">
            {[...NAV, ...MORE].map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="block border-b border-hairline py-3.5 text-body-l">
                  {n.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/wishlist" className="block border-b border-hairline py-3.5 text-body-l">
                Wishlist{saved ? <span className="num ml-2 text-muted">{saved}</span> : null}
              </Link>
            </li>
          </ul>
        </div>
      </dialog>
    </header>
  );
}
