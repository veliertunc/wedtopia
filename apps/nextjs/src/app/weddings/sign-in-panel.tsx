"use client";

import { useState } from "react";

import { authClient } from "~/auth/client";

/** Shows who is signed in, or lets a couple or supplier sign in or join. */
export default function SignInPanel({
  discordEnabled,
  callbackURL,
  onChange,
}: {
  discordEnabled: boolean;
  callbackURL: string;
  onChange?: () => void;
}) {
  const { data: session, isPending } = authClient.useSession();
  const [joining, setJoining] = useState(false);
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

  if (isPending) return null;
  if (session)
    return (
      <div className="w-signin w-signin-row">
        <p>
          Signed in as <strong>{session.user.name}</strong> ·{" "}
          {session.user.email}
        </p>
        <button
          className="w-button w-outline"
          disabled={busy}
          onClick={() => void run(() => authClient.signOut())}
        >
          Sign out
        </button>
        {status && <p role="alert">{status}</p>}
      </div>
    );
  return (
    <form
      className="w-signin"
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
        {joining
          ? "One account for couples and suppliers."
          : "Sign in to send requests, agree deals or run your supplier studio."}
      </p>
      <div className="w-signin-fields">
        {joining && (
          <label>
            Your name
            <input
              required
              maxLength={100}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        <label>
          Email
          <input
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Password
          <input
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
      <div className="w-modal-actions">
        <button className="w-button w-dark" disabled={busy}>
          {joining ? "Create account" : "Sign in"}
        </button>
        <button
          className="w-link"
          type="button"
          onClick={() => {
            setJoining(!joining);
            setStatus("");
          }}
        >
          {joining ? "I already have an account" : "Create an account"}
        </button>
        {discordEnabled && (
          <button
            className="w-button w-outline"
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
      {status && <p role="alert">{status}</p>}
    </form>
  );
}
