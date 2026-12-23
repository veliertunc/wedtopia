"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { awaitingShop } from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";
import { authClient } from "~/auth/client";
import { businessWords, capital } from "../_lib/business";
import { ShopProvider, useShopState } from "../_lib/shop-data";
import { AccountLinks } from "../../weddings/account-links";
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
    <header className={ui.header}>
      <Link className={ui.logo} href="/weddings">
        wedtopia.
      </Link>
      {waiting !== undefined && (
        <nav className={ui.nav} aria-label="Dashboard">
          {links.map(([href, label]) => (
            <Link
              className={ui.navLink}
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
                  <span className={ui.count}>{waiting}</span>
                </>
              )}
            </Link>
          ))}
        </nav>
      )}
      <AccountLinks />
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
      <main className={ui.main}>
        {status && (
          <p className={ui.status} role="status">
            {status}
          </p>
        )}
        {!data ? (
          status ? (
            <button className={ui.darkButton} onClick={() => void reload()}>
              Try again
            </button>
          ) : (
            <p>Opening your dashboard…</p>
          )
        ) : data.shops.length ? (
          children
        ) : (
          <div className={ui.empty}>
            <h1 className={ui.pageTitle}>This account has no business yet.</h1>
            <p className="m-[15px]">
              Businesses and couples use separate accounts. Register your
              business, or sign out and use your business account.
            </p>
            <div className={cn(ui.actions, "justify-center")}>
              <Link className={ui.darkButton} href="/register">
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
      className="mt-[60px] border-b-0"
    />
  );
  return (
    <div className={cn(ui.page, "[&_button:disabled]:cursor-default")}>
      {session ? (
        // Another account starts from nothing, never from the last one's data.
        <ShopProvider key={session.user.id}>
          <Loaded account={account}>{children}</Loaded>
        </ShopProvider>
      ) : (
        <>
          <Header />
          <main className={ui.main}>
            <h1 className={ui.pageTitle}>Business dashboard</h1>
            {isPending ? <p>Loading…</p> : account}
          </main>
        </>
      )}
    </div>
  );
}
