import { headers } from "next/headers";
import { redirect } from "next/navigation";

import type { ShopDashboard } from "@acme/api/weddings/marketplace";

/** Whether the visitor is signed in with an account that owns a business. */
async function ownsBusiness() {
  const cookie = (await headers()).get("cookie");
  if (!cookie?.includes("session_token")) return false;
  // eslint-disable-next-line no-restricted-properties
  const base = process.env.WEDDINGS_GATEWAY_URL ?? "http://localhost:3001";
  try {
    const response = await fetch(new URL("/api/weddings/supplier", base), {
      headers: { cookie },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    return ((await response.json()) as ShopDashboard).shops.length > 0;
  } catch {
    // The home page also works while the gateway is offline.
    return false;
  }
}
/** Businesses start at their dashboard, couples and visitors at the home page. */
export default async function RootPage() {
  redirect((await ownsBusiness()) ? "/dashboard" : "/weddings");
}
