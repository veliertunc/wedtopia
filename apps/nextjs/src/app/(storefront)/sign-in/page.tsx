import type { Metadata } from "next";
import Link from "next/link";

import * as ui from "~/app/_components/ui";
import { env } from "~/env";
import AccountEntry from "../_components/account-entry";

export const metadata: Metadata = { title: "Sign in — Wedtopia" };
// Read sign-in options when the server runs, not when the image is built.
export const dynamic = "force-dynamic";
export default function SignInPage() {
  return (
    <>
      <h1 className={ui.pageTitle}>Sign in</h1>
      <p className={ui.bodyText}>
        Couples and businesses sign in here. New to Wedtopia?{" "}
        <Link className="underline" href="/register">
          Sign up
        </Link>
        .
      </p>
      <AccountEntry
        discordEnabled={!!env.AUTH_DISCORD_ID && !!env.AUTH_DISCORD_SECRET}
      />
    </>
  );
}
