import type { Metadata } from "next";
import Link from "next/link";

import RegisterChoices from "../../weddings/register-choices";

export const metadata: Metadata = {
  title: "Register — Wedtopia",
  description:
    "Plan your wedding, or offer your place, music, products or services to couples.",
};
export default function RegisterPage() {
  return (
    <>
      <h1>How will you use Wedtopia?</h1>
      <p className="ws-text">
        Couples and businesses use separate accounts. Already registered?{" "}
        <Link href="/sign-in">Sign in</Link>.
      </p>
      <RegisterChoices />
    </>
  );
}
