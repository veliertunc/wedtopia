"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import * as ui from "~/app/_components/ui";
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
    <header className={ui.header}>
      <Link className={ui.logo} href="/weddings">
        wedtopia.
      </Link>
      <nav className={ui.nav} aria-label="Main navigation">
        {links.map(([href, label]) => (
          <Link
            className={ui.navLink}
            key={href}
            href={href}
            aria-current={current(href)}
          >
            {label}
          </Link>
        ))}
        <Link
          className={ui.navLink}
          href="/cart"
          aria-current={current("/cart")}
        >
          Cart <span className={ui.count}>{cart.length}</span>
        </Link>
      </nav>
      <AccountLinks />
    </header>
  );
}
