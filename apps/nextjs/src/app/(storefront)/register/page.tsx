import type { Metadata } from "next";
import Link from "next/link";

import * as ui from "~/app/_components/ui";
import RegisterChoices from "../../weddings/register-choices";

export const metadata: Metadata = {
  title: "Sign up — Wedtopia",
  description:
    "Plan your wedding, or offer your place, music, products or services to couples.",
};
export default function RegisterPage() {
  return (
    <>
      <h1 className={ui.pageTitle}>How will you use Wedtopia?</h1>
      <p className={ui.bodyText}>
        Couples and businesses use separate accounts. Already registered?{" "}
        <Link className="underline" href="/sign-in">
          Sign in
        </Link>
        .
      </p>
      <RegisterChoices />
    </>
  );
}
