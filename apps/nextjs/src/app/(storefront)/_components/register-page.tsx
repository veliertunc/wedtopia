import Link from "next/link";

import type { BusinessKind } from "@acme/api/weddings/marketplace";

import * as ui from "~/app/_components/ui";
import { env } from "~/env";
import { businessWords } from "../../dashboard/_lib/business";
import RegisterForm from "./register-form";

export default function RegisterPage({ kind }: { kind: BusinessKind }) {
  const words = businessWords[kind];
  return (
    <>
      <Link className={ui.textLink} href="/register">
        ← Other kinds of account
      </Link>
      <h1 className={ui.pageTitle}>{words.title}</h1>
      <p className={ui.bodyText}>
        {words.intro} Already registered?{" "}
        <Link className="underline" href="/dashboard">
          Sign in to your dashboard
        </Link>
        .
      </p>
      <RegisterForm
        kind={kind}
        discordEnabled={!!env.AUTH_DISCORD_ID && !!env.AUTH_DISCORD_SECRET}
      />
    </>
  );
}
