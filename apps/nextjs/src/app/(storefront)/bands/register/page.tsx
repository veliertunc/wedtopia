import type { Metadata } from "next";

import RegisterPage from "../../_components/register-page";
import { businessWords } from "../../../dashboard/_lib/business";

export const metadata: Metadata = {
  title: `${businessWords.performer.title} — Wedtopia`,
  description: businessWords.performer.intro,
};
// Read sign-in options when the server runs, not when the image is built.
export const dynamic = "force-dynamic";
export default function RegisterBandPage() {
  return <RegisterPage kind="performer" />;
}
