"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { awaitingShop } from "@acme/api/weddings/marketplace";

import { authClient } from "~/auth/client";
import { businessWords, capital } from "../_lib/business";
import { ShopProvider, useShopState } from "../_lib/shop-data";
import SignInPanel from "../../weddings/sign-in-panel";

const links = [
  ["/dashboard", "Overview"],
  ["/dashboard/products", "Products"],
  ["/dashboard/orders", "Orders"],
  ["/dashboard/profile", "Details"],
] as const;

function Header({
  waiting,
  items = "Products",
  onNavigate,
}: {
  items?: string;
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
        <nav className="ws-nav" aria-label="Dashboard">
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
              {label === "Products" ? items : label}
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
  const kind = data?.shops[0]?.kind;
  return (
    <>
      <Header
        onNavigate={clearStatus}
        items={kind && capital(businessWords[kind].items)}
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
            <p>Opening your dashboard…</p>
          )
        ) : data.shops.length ? (
          children
        ) : (
          <div className="w-empty">
            <h1>This account has no business yet.</h1>
            <p>
              Businesses and couples use separate accounts. Register your
              business, or sign out and use your business account.
            </p>
            <div className="w-modal-actions ws-center">
              <Link className="w-button w-dark" href="/register">
                Register a business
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
            <h1>Business dashboard</h1>
            {isPending ? <p>Loading…</p> : account}
          </main>
        </>
      )}
    </div>
  );
}
