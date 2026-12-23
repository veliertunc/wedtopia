"use client";

import Link from "next/link";

import type { BusinessKind } from "@acme/api/weddings/marketplace";

import { authClient } from "~/auth/client";
import { businessWords } from "../dashboard/_lib/business";
import RegisterChoices from "./register-choices";

/** True once it is certain that nobody is signed in. */
function useSignedOut() {
  const { data: session, isPending } = authClient.useSession();
  return !isPending && !session;
}
/** Sign-in and registration in every header, for visitors without a session. */
export function AccountLinks() {
  if (!useSignedOut()) return null;
  return (
    <div className="w-account-links">
      <Link href="/sign-in">Sign in</Link>
      <Link className="w-button w-dark" href="/register">
        Register
      </Link>
    </div>
  );
}
/** Invites businesses to register, next to the listings they would join. */
export function RegisterPrompt({ kind }: { kind: BusinessKind }) {
  const words = businessWords[kind];
  if (!useSignedOut()) return null;
  return (
    <p className="w-register-prompt">
      {words.question}{" "}
      <Link className="w-link" href={words.register}>
        {words.title} →
      </Link>
    </p>
  );
}
export function JoinSection() {
  if (!useSignedOut()) return null;
  return (
    <section className="w-join" aria-labelledby="join-title">
      <h2 id="join-title">Join Wedtopia</h2>
      <p>
        Plan your own wedding, or offer your place, music or services to
        couples. Already registered? <Link href="/sign-in">Sign in</Link>.
      </p>
      <RegisterChoices />
    </section>
  );
}
