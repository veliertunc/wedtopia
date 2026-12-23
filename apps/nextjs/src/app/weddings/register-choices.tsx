import Link from "next/link";

import { businessKinds } from "@acme/api/weddings/marketplace";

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
export default function RegisterChoices() {
  return (
    <ul className="w-join-grid">
      {choices.map(({ type, summary, register, title }) => (
        <li key={register}>
          <h3>{type}</h3>
          <p>{summary}</p>
          <Link className="w-button w-dark" href={register}>
            {title}
          </Link>
        </li>
      ))}
    </ul>
  );
}
