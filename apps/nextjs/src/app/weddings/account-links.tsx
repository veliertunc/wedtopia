"use client";

import Link from "next/link";

import type { BusinessKind } from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";
import { authClient } from "~/auth/client";
import { businessWords } from "../dashboard/_lib/business";
import ProfileMenu from "./profile-menu";
import RegisterChoices from "./register-choices";

/** True once it is certain that nobody is signed in. */
function useSignedOut() {
  const { data: session, isPending } = authClient.useSession();
  return !isPending && !session;
}
/** The end of every header: a profile menu, or buttons to sign in or up. */
export function AccountLinks({ home = false }: { home?: boolean }) {
  const { data: session, isPending } = authClient.useSession();
  if (session)
    return (
      <ProfileMenu
        name={session.user.name}
        email={session.user.email}
        className={
          home
            ? ""
            : "max-[550px]:absolute max-[550px]:top-3.5 max-[550px]:right-5"
        }
      />
    );
  if (isPending) return null;
  return (
    <div
      data-signed-out
      className={cn(
        "flex items-center gap-2.5 whitespace-nowrap",
        home && "max-[760px]:w-full max-[760px]:justify-between",
      )}
    >
      <Link
        className={cn(
          home ? ui.smallOutlineButton : ui.outlineButton,
          "px-[18px] py-[11px]",
        )}
        href="/sign-in"
      >
        Sign in
      </Link>
      <Link
        className={cn(
          home ? ui.smallDarkButton : ui.darkButton,
          "px-[18px] py-[11px]",
        )}
        href="/register"
      >
        Sign up
      </Link>
    </div>
  );
}
/** Invites businesses to register, next to the listings they would join. */
export function RegisterPrompt({ kind }: { kind: BusinessKind }) {
  const words = businessWords[kind];
  if (!useSignedOut()) return null;
  return (
    <p className="mb-5">
      {words.question}{" "}
      <Link className={cn(ui.textLink, "underline")} href={words.register}>
        {words.title} →
      </Link>
    </p>
  );
}
export function JoinSection() {
  if (!useSignedOut()) return null;
  return (
    <section
      className="mx-auto my-[50px] max-w-[1440px] px-[5%]"
      aria-labelledby="join-title"
    >
      <h2
        className="font-display text-[32px]/[1.2] tracking-[-0.9px]"
        id="join-title"
      >
        Join Wedtopia
      </h2>
      <p>
        Plan your own wedding, or offer your place, music or services to
        couples. Already registered?{" "}
        <Link className="underline" href="/sign-in">
          Sign in
        </Link>
        .
      </p>
      <RegisterChoices home />
    </section>
  );
}
