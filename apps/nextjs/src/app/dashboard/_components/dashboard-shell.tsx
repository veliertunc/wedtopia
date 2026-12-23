"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { awaitingShop } from "@acme/api/weddings/marketplace";

import { authClient } from "~/auth/client";
import { ShopProvider, useShopState } from "../_lib/shop-data";
import SignInPanel from "../../weddings/sign-in-panel";

const links = [
  ["/dashboard", "Overview"],
  ["/dashboard/products", "Products"],
  ["/dashboard/orders", "Orders"],
  ["/dashboard/profile", "Shop details"],
] as const;

function Header({
  waiting,
  onNavigate,
}: {
  waiting?: number;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <header className="w-header">
      <Link className="w-logo" href="/weddings">
        wedtopia.
      </Link>
      {waiting !== undefined && (
        <nav className="ws-nav" aria-label="Shop dashboard">
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={
                (
                  href === "/dashboard"
                    ? pathname === href
                    : pathname.startsWith(href)
                )
                  ? "page"
                  : undefined
              }
            >
              {label}
              {href === "/dashboard/orders" && waiting > 0 && (
                <>
                  {" "}
                  <span className="w-count">{waiting}</span>
                </>
              )}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
function Loaded({
  account,
  children,
}: {
  account: React.ReactNode;
  children: React.ReactNode;
}) {
  const { data, status, clearStatus, reload } = useShopState();
  const waiting = data && awaitingShop(data);
  return (
    <>
      <Header
        onNavigate={clearStatus}
        waiting={
          data?.shops.length && waiting
            ? waiting.bookings.length + waiting.deals.length
            : undefined
        }
      />
      <main className="wm-content">
        {status && (
          <p className="wm-status" role="status">
            {status}
          </p>
        )}
        {!data ? (
          status ? (
            <button className="w-button w-dark" onClick={() => void reload()}>
              Try again
            </button>
          ) : (
            <p>Opening your shop…</p>
          )
        ) : data.shops.length ? (
          children
        ) : (
          <div className="w-empty">
            <h1>This account has no shop yet.</h1>
            <p>
              Shops and couples use separate accounts. Open a shop, or sign out
              and use your shop account.
            </p>
            <div className="w-modal-actions ws-center">
              <Link className="w-button w-dark" href="/shops/register">
                Open a shop
              </Link>
            </div>
          </div>
        )}
        {account}
      </main>
    </>
  );
}
export default function DashboardShell({
  discordEnabled,
  children,
}: {
  discordEnabled: boolean;
  children: React.ReactNode;
}) {
  const { data: session, isPending } = authClient.useSession();
  const account = (
    <SignInPanel
      discordEnabled={discordEnabled}
      callbackURL="/dashboard"
      shop
    />
  );
  return (
    <div className="wedtopia wm-page ws-page wd-page">
      {session ? (
        // Another account starts from nothing, never from the last one's data.
        <ShopProvider key={session.user.id}>
          <Loaded account={account}>{children}</Loaded>
        </ShopProvider>
      ) : (
        <>
          <Header />
          <main className="wm-content">
            <h1>Shop dashboard</h1>
            {isPending ? <p>Loading…</p> : account}
          </main>
        </>
      )}
    </div>
  );
}
