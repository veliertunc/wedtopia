"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import type { ShopProfile } from "../../../dashboard/_components/shop-fields";
import { authClient } from "~/auth/client";
import ShopFields from "../../../dashboard/_components/shop-fields";
import { api } from "../../../weddings/api";
import SignInPanel from "../../../weddings/sign-in-panel";

/** Creates the owner's account and opens the shop in one step. */
export default function RegisterForm({
  discordEnabled,
}: {
  discordEnabled: boolean;
}) {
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
    setBusy(true);
    setStatus("");
    try {
      // If opening the shop fails, the account stays and only that step repeats.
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
      await api("shop-register", shop);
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
            This account will become your shop account, which cannot place
            orders as a couple. To keep them apart, sign out and register with
            another email address.
          </p>
        </>
      )}
      <form
        className="ws-form"
        onSubmit={(event) => {
          event.preventDefault();
          void register();
        }}
      >
        {!session && (
          <>
            <h2>Your account</h2>
            <div className="w-plan-fields">
              <label>
                Your name
                <input
                  required
                  maxLength={100}
                  autoComplete="name"
                  value={owner.name}
                  onChange={(e) => setOwner({ ...owner, name: e.target.value })}
                />
              </label>
              <label>
                Email
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={owner.email}
                  onChange={(e) =>
                    setOwner({ ...owner, email: e.target.value })
                  }
                />
              </label>
              <label>
                Password, at least 8 characters
                <input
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
              <div className="w-modal-actions">
                <button
                  className="w-button w-outline"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void authClient.signIn.social({
                      provider: "discord",
                      callbackURL: "/shops/register",
                    })
                  }
                >
                  Use Discord instead
                </button>
              </div>
            )}
          </>
        )}
        <h2>Your shop</h2>
        <ShopFields value={shop} onChange={setShop} />
        {status && <p role="alert">{status}</p>}
        <div className="w-modal-actions">
          <button className="w-button w-dark" disabled={busy}>
            {busy ? "Opening your shop…" : "Open my shop"}
          </button>
        </div>
      </form>
    </>
  );
}
