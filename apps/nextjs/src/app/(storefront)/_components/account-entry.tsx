"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import type { ShopDashboard } from "@acme/api/weddings/marketplace";

import { authClient } from "~/auth/client";
import { api } from "../../weddings/api";
import SignInPanel from "../../weddings/sign-in-panel";

/** Signs people in or up, then takes them to the right page for their account. */
export default function AccountEntry({
  discordEnabled,
  join = false,
}: {
  discordEnabled: boolean;
  join?: boolean;
}) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let left = false;
    const couplePage = join ? "/places" : "/weddings/marketplace";
    api<ShopDashboard>("supplier")
      .then(({ shops }) => (shops.length ? "/dashboard" : couplePage))
      .catch(() => couplePage)
      .then((page) => {
        if (!left) router.replace(page);
      })
      .catch(() => undefined);
    return () => {
      left = true;
    };
  }, [userId, join, router]);
  if (session) return <p>Opening your account…</p>;
  return (
    <SignInPanel
      discordEnabled={discordEnabled}
      callbackURL={join ? "/register/couple" : "/sign-in"}
      join={join}
    />
  );
}
