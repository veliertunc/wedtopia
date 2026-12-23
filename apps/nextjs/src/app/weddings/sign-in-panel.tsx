"use client";

import { useState } from "react";
import Link from "next/link";

import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";
import { authClient } from "~/auth/client";

/** Shows who is signed in, or lets a couple sign in or join, or a business sign in. */
export default function SignInPanel({
  discordEnabled,
  callbackURL,
  onChange,
  shop = false,
  join = false,
  className,
  compact = false,
}: {
  discordEnabled: boolean;
  callbackURL: string;
  onChange?: () => void;
  /** Businesses register on their own pages, so this panel only signs them in. */
  shop?: boolean;
  /** Start with the form for a new couple account. */
  join?: boolean;
  className?: string;
  /** Smaller text, for the dialog on the home page. */
  compact?: boolean;
}) {
  const { data: session, isPending } = authClient.useSession();
  const [joining, setJoining] = useState(join);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function run(
    action: () => Promise<{ error?: { message?: string } | null }>,
  ) {
    setBusy(true);
    setStatus("");
    try {
      const { error } = await action();
      if (error) setStatus(error.message ?? "Please check your details.");
      else {
        setPassword("");
        onChange?.();
      }
    } catch {
      setStatus("Sign-in is unavailable. Please try again later.");
    } finally {
      setBusy(false);
    }
  }

  const panel = cn(
    "border-line text-soft mb-[25px] border-b py-4",
    compact ? "text-[12px]" : "mt-[25px] border-t",
    className,
  );
  const dark = compact ? ui.dialogDarkButton : ui.darkButton;
  const outline = compact ? ui.dialogOutlineButton : ui.outlineButton;
  const link = cn(ui.textLink, compact && "text-[12px]");
  const label = cn("flex flex-col gap-[7px]", compact && "text-[11px]");
  const input = cn(ui.input, compact ? "text-[11px]" : "text-[14px]");
  if (isPending) return null;
  if (session)
    return (
      <div
        className={cn(
          panel,
          "flex flex-wrap items-center justify-between gap-5",
        )}
      >
        <p>
          Signed in as <strong>{session.user.name}</strong> ·{" "}
          {session.user.email}
        </p>
        <button
          className={compact ? ui.smallOutlineButton : outline}
          disabled={busy}
          onClick={() => void run(() => authClient.signOut())}
        >
          Sign out
        </button>
        {status && (
          <p className="text-alert mt-3" role="alert">
            {status}
          </p>
        )}
      </div>
    );
  return (
    <form
      className={panel}
      onSubmit={(event) => {
        event.preventDefault();
        void run(() =>
          joining
            ? authClient.signUp.email({ name: name.trim(), email, password })
            : authClient.signIn.email({ email, password }),
        );
      }}
    >
      <p>
        {shop
          ? "Sign in with your business account."
          : joining
            ? "Create your couple account."
            : "Sign in to send requests and agree deals."}
      </p>
      <div className="mt-[15px] grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-[15px]">
        {joining && (
          <label className={label}>
            Your name
            <input
              className={input}
              required
              maxLength={100}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        <label className={label}>
          Email
          <input
            className={input}
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className={label}>
          Password
          <input
            className={input}
            required
            type="password"
            minLength={8}
            maxLength={128}
            autoComplete={joining ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
      </div>
      <div className={ui.actions}>
        <button className={dark} disabled={busy}>
          {joining ? "Create account" : "Sign in"}
        </button>
        {shop ? (
          <Link className={link} href="/register">
            Register a new business
          </Link>
        ) : (
          <button
            className={link}
            type="button"
            onClick={() => {
              setJoining(!joining);
              setStatus("");
            }}
          >
            {joining ? "I already have an account" : "Create an account"}
          </button>
        )}
        {discordEnabled && (
          <button
            className={outline}
            type="button"
            disabled={busy}
            onClick={() =>
              void run(() =>
                authClient.signIn.social({ provider: "discord", callbackURL }),
              )
            }
          >
            Continue with Discord
          </button>
        )}
      </div>
      {status && (
        <p className="text-alert mt-3" role="alert">
          {status}
        </p>
      )}
    </form>
  );
}
