import Link from "next/link";

import type { BookableProps } from "../_lib/bookable";
import type { BookableKind } from "../_lib/sections";
import * as ui from "~/app/_components/ui";
import { readBookable } from "../_lib/bookable";
import { readQuery } from "../_lib/gateway";
import { sections } from "../_lib/sections";
import AddToCartForm from "./add-to-cart-form";

/** The page that adds one place or performer to the cart. */
export default async function BookableForm({
  kind,
  ...props
}: BookableProps & { kind: BookableKind }) {
  const { listing } = await readBookable(props, kind);
  const query = await readQuery(props.searchParams);
  return (
    <>
      <Link
        className={ui.textLink}
        href={`${sections[kind].path}/${listing.id}`}
      >
        ← {listing.title}
      </Link>
      <h1 className={ui.pageTitle}>Book {listing.title}</h1>
      <AddToCartForm
        listing={listing}
        ceremonyDate={query("ceremonyDate")}
        guestCount={query("guests")}
      />
    </>
  );
}
