import type { Metadata } from "next";
import Link from "next/link";

import { env } from "~/env";
import AccountEntry from "../../_components/account-entry";

export const metadata: Metadata = { title: "Register as a couple — Wedtopia" };
// Read sign-in options when the server runs, not when the image is built.
export const dynamic = "force-dynamic";
export default function RegisterCouplePage() {
  return (
    <>
      <h1>Register as a couple</h1>
      <p className="ws-text">
        Send booking requests, order flowers and agree deals with caterers.
        Offering something instead?{" "}
        <Link href="/register">Register your business</Link>.
      </p>
      <AccountEntry
        discordEnabled={!!env.AUTH_DISCORD_ID && !!env.AUTH_DISCORD_SECRET}
        join
      />
    </>
  );
}
