import Link from "next/link";

import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";
import StoreHeader from "./_components/store-header";

export default function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={ui.page}>
      <StoreHeader />
      <main className={ui.main}>{children}</main>
      <footer className={ui.footer}>
        <Link
          className={cn(ui.logo, "text-[28px] max-[760px]:text-[28px]")}
          href="/weddings"
        >
          wedtopia.
        </Link>
        <p className={ui.footerText}>
          Listings are supplier-entered and not independently verified. No
          payment is collected online.
        </p>
        <p className={ui.footerText}>
          Own a business?{" "}
          <Link className="underline" href="/register">
            Register it
          </Link>{" "}
          or{" "}
          <Link className="underline" href="/dashboard">
            open your dashboard
          </Link>
          .
        </p>
      </footer>
    </div>
  );
}
