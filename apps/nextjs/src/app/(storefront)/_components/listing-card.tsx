import Link from "next/link";

import type { LiveRental } from "@acme/api/weddings/marketplace";
import { money } from "@acme/api/weddings/domain";
import {
  priceUnit,
  serviceKind,
  stockUnit,
} from "@acme/api/weddings/marketplace";

import CategoryArt from "./category-art";

export default function ListingCard({
  listing,
  href,
  action,
}: {
  listing: LiveRental;
  href: string;
  action: string;
}) {
  const seatsGuests =
    listing.category === "Venues" || serviceKind(listing.category) === "deal";
  return (
    <article className="wm-listing">
      <CategoryArt category={listing.category} label={listing.city} />
      <div className="wm-listing-copy">
        <h2>
          <Link href={href}>{listing.title}</Link>
        </h2>
        <p className="ws-clamp">{listing.description}</p>
        <p>
          {seatsGuests && `Up to ${listing.capacity} guests`}
          {seatsGuests && listing.available !== undefined && " · "}
          {listing.available !== undefined &&
            (listing.available
              ? `${listing.available} ${stockUnit(listing.category)} available`
              : "Fully booked on this date")}
        </p>
        <div className="wm-listing-bottom">
          <strong>
            {money(listing.price)} <small>{priceUnit(listing.category)}</small>
          </strong>
          <Link className="w-button w-dark" href={href}>
            {action}
          </Link>
        </div>
      </div>
    </article>
  );
}
