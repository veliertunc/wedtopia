import Link from "next/link";

import StoreHeader from "./_components/store-header";

import "../weddings/weddings.css";
import "../weddings/marketplace/marketplace.css";
import "./storefront.css";

export default function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="wedtopia wm-page ws-page">
      <StoreHeader />
      <main className="wm-content">{children}</main>
      <footer className="w-footer">
        <Link className="w-logo" href="/weddings">
          wedtopia.
        </Link>
        <p>
          Listings are supplier-entered and not independently verified. No
          payment is collected online.
        </p>
        <p>
          Own a shop? <Link href="/shops/register">Register it</Link> or{" "}
          <Link href="/dashboard">open your dashboard</Link>.
        </p>
      </footer>
    </div>
  );
}
