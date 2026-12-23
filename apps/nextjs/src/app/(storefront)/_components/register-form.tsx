"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import type { BusinessKind } from "@acme/api/weddings/marketplace";
import { businessProfile } from "@acme/api/weddings/marketplace";

import type { ShopProfile } from "../../dashboard/_components/shop-fields";
import * as ui from "~/app/_components/ui";
import { authClient } from "~/auth/client";
import ShopFields from "../../dashboard/_components/shop-fields";
import { businessWords } from "../../dashboard/_lib/business";
import { api } from "../../weddings/api";
import SignInPanel from "../../weddings/sign-in-panel";

/** Creates the owner's account and registers the business in one step. */
export default function RegisterForm({
  kind,
  discordEnabled,
}: {
  kind: BusinessKind;
  discordEnabled: boolean;
}) {
  const words = businessWords[kind];
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [owner, setOwner] = useState({ name: "", email: "", password: "" });
  const [shop, setShop] = useState<ShopProfile>({
    name: "",
    city: "",
    contact: "",
    description: "",
  });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function register() {
    // Checked first, so a mistake here does not leave an account without a business.
    const profile = businessProfile.safeParse(shop);
    if (!profile.success) {
      setStatus(
        profile.error.issues[0]?.message ?? "Please check the details.",
      );
      return;
    }
    setBusy(true);
    setStatus("");
    try {
      // If registering the business fails, the account stays and only that step repeats.
      if (!session) {
        const { error } = await authClient.signUp.email({
          ...owner,
          name: owner.name.trim(),
        });
        if (error) {
          setStatus(error.message ?? "Please check your account details.");
          return;
        }
      }
      await api("shop-register", { kind, ...profile.data });
      router.push("/dashboard");
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (isPending) return <p>Loading…</p>;
  return (
    <>
      {session && !busy && (
        <>
          <SignInPanel discordEnabled={discordEnabled} callbackURL="" shop />
          <p>
            This account will become a business account, which cannot place
            orders as a couple. To keep them apart, sign out and register with
            another email address.
          </p>
        </>
      )}
      <form
        className={ui.formCard}
        onSubmit={(event) => {
          event.preventDefault();
          void register();
        }}
      >
        {!session && (
          <>
            <h2 className={ui.title}>Your account</h2>
            <div className={ui.fields}>
              <label className={ui.field}>
                Your name
                <input
                  className={ui.input}
                  required
                  maxLength={100}
                  autoComplete="name"
                  value={owner.name}
                  onChange={(e) => setOwner({ ...owner, name: e.target.value })}
                />
              </label>
              <label className={ui.field}>
                Email
                <input
                  className={ui.input}
                  required
                  type="email"
                  autoComplete="email"
                  value={owner.email}
                  onChange={(e) =>
                    setOwner({ ...owner, email: e.target.value })
                  }
                />
              </label>
              <label className={ui.field}>
                Password, at least 8 characters
                <input
                  className={ui.input}
                  required
                  type="password"
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={owner.password}
                  onChange={(e) =>
                    setOwner({ ...owner, password: e.target.value })
                  }
                />
              </label>
            </div>
            {discordEnabled && (
              <div className={ui.actions}>
                <button
                  className={ui.outlineButton}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void authClient.signIn.social({
                      provider: "discord",
                      callbackURL: words.register,
                    })
                  }
                >
                  Use Discord instead
                </button>
              </div>
            )}
          </>
        )}
        <h2 className={ui.title}>{words.details}</h2>
        <ShopFields kind={kind} value={shop} onChange={setShop} />
        {status && (
          <p className="text-alert" role="alert">
            {status}
          </p>
        )}
        <div className={ui.actions}>
          <button className={ui.darkButton} disabled={busy}>
            {busy ? "Registering…" : "Register"}
          </button>
        </div>
      </form>
    </>
  );
}
