"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useCart } from "../_lib/cart-store";
import { AccountLinks } from "../../weddings/account-links";

const links = [
  ["/places", "Places"],
  ["/bands", "Bands"],
  ["/shops", "Shops"],
  ["/weddings/marketplace", "My requests"],
] as const;
export default function StoreHeader() {
  const pathname = usePathname();
  const cart = useCart();
  const current = (href: string) =>
    pathname.startsWith(href) ? "page" : undefined;
  return (
    <header className="w-header">
      <Link className="w-logo" href="/weddings">
        wedtopia.
      </Link>
      <nav className="ws-nav" aria-label="Main navigation">
        {links.map(([href, label]) => (
          <Link key={href} href={href} aria-current={current(href)}>
            {label}
          </Link>
        ))}
        <Link href="/cart" aria-current={current("/cart")}>
          Cart <span className="w-count">{cart.length}</span>
        </Link>
      </nav>
      <AccountLinks />
    </header>
  );
}
