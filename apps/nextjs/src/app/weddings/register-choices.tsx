import Link from "next/link";

import { businessKinds } from "@acme/api/weddings/marketplace";

import * as ui from "~/app/_components/ui";
import { businessWords } from "../dashboard/_lib/business";

const choices = [
  {
    type: "Couple",
    summary: "Book places, bands, flowers and food for your own wedding.",
    register: "/register/couple",
    title: "Register as a couple",
  },
  ...businessKinds.map((kind) => businessWords[kind]),
];
/** One card per kind of account. */
export default function RegisterChoices({ home = false }: { home?: boolean }) {
  return (
    <ul className="mt-[25px] grid grid-cols-2 gap-5 max-[550px]:grid-cols-1">
      {choices.map(({ type, summary, register, title }) => (
        <li
          className="shadow-card flex flex-col items-start rounded-[8px] bg-[#f1f3eb] p-6"
          key={register}
        >
          <h3 className={home ? "font-display text-[23px]/[1.2]" : ui.subtitle}>
            {type}
          </h3>
          <p className="mt-2.5 mb-5 flex-1">{summary}</p>
          <Link
            className={home ? ui.smallDarkButton : ui.darkButton}
            href={register}
          >
            {title}
          </Link>
        </li>
      ))}
    </ul>
  );
}
