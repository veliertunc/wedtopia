import type { Metadata } from "next";

import { env } from "~/env";
import MarketplaceApp from "./marketplace-app";

export const metadata: Metadata = {
  title: "Wedtopia — Your requests and supplier studio",
  description: "Follow your bookings and deals, or run your wedding business.",
};
// Read sign-in options when the server runs, not when the image is built.
export const dynamic = "force-dynamic";
export default function Page() {
  return (
    <MarketplaceApp
      discordEnabled={!!env.AUTH_DISCORD_ID && !!env.AUTH_DISCORD_SECRET}
    />
  );
}
