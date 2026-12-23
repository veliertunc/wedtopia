import type { Metadata } from "next";

import { env } from "~/env";
import DashboardShell from "./_components/dashboard-shell";

import "../weddings/weddings.css";
import "../weddings/marketplace/marketplace.css";
import "../(storefront)/storefront.css";
import "./dashboard.css";

export const metadata: Metadata = { title: "Shop dashboard — Wedtopia" };
// Read sign-in options when the server runs, not when the image is built.
export const dynamic = "force-dynamic";
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardShell
      discordEnabled={!!env.AUTH_DISCORD_ID && !!env.AUTH_DISCORD_SECRET}
    >
      {children}
    </DashboardShell>
  );
}
