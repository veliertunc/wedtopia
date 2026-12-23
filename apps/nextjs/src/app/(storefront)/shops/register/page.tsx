import type { Metadata } from "next";
import Link from "next/link";

import { env } from "~/env";
import RegisterForm from "./register-form";

export const metadata: Metadata = {
  title: "Register your shop — Wedtopia",
  description: "Open a shop account and sell to couples planning their day.",
};
// Read sign-in options when the server runs, not when the image is built.
export const dynamic = "force-dynamic";
export default function RegisterShopPage() {
  return (
    <>
      <h1>Register your shop</h1>
      <p className="ws-text">
        For venues, florists, caterers, pastry chefs, and dress, car or
        equipment rental. Already registered?{" "}
        <Link href="/dashboard">Sign in to your dashboard</Link>.
      </p>
      <RegisterForm
        discordEnabled={!!env.AUTH_DISCORD_ID && !!env.AUTH_DISCORD_SECRET}
      />
    </>
  );
}
