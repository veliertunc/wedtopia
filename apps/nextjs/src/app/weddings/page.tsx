import type { Metadata } from "next";

import { env } from "~/env";
import WeddingApp from "./wedding-app";

export const metadata: Metadata = {
  title: "Wedtopia — A day that's entirely yours",
  description:
    "Discover beautiful wedding venues, rent the details, and bring your celebration together in one thoughtful plan.",
};
// Read sign-in options when the server runs, not when the image is built.
export const dynamic = "force-dynamic";
export default function WeddingsPage() {
  return (
    <WeddingApp
      discordEnabled={!!env.AUTH_DISCORD_ID && !!env.AUTH_DISCORD_SECRET}
    />
  );
}
