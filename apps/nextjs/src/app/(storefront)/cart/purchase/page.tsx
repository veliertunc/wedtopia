import type { Metadata } from "next";

import * as ui from "~/app/_components/ui";
import { env } from "~/env";
import Checkout from "./checkout";

export const metadata: Metadata = { title: "Checkout — Wedtopia" };
// Read sign-in options when the server runs, not when the image is built.
export const dynamic = "force-dynamic";
export default function PurchasePage() {
  return (
    <>
      <h1 className={ui.pageTitle}>Checkout</h1>
      <Checkout
        discordEnabled={!!env.AUTH_DISCORD_ID && !!env.AUTH_DISCORD_SECRET}
      />
    </>
  );
}
