import type { Metadata } from "next";
import Link from "next/link";

import type { SearchParams } from "../../../_lib/gateway";
import AddToCartForm from "../../../_components/add-to-cart-form";
import { readQuery } from "../../../_lib/gateway";
import { readPlace } from "../../../_lib/place";

export const metadata: Metadata = { title: "Book a place — Wedtopia" };
export default async function BookPlacePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { listing } = await readPlace((await params).id);
  const query = await readQuery(searchParams);
  return (
    <>
      <Link className="w-link" href={`/places/${listing.id}`}>
        ← {listing.title}
      </Link>
      <h1>Book {listing.title}</h1>
      <AddToCartForm
        listing={listing}
        ceremonyDate={query("ceremonyDate")}
        guestCount={query("guests")}
      />
    </>
  );
}
