import Link from "next/link";

import type { LiveRental } from "@acme/api/weddings/marketplace";
import { money } from "@acme/api/weddings/domain";
import {
  availabilityText,
  hostsGuests,
  priceUnit,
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
  const seatsGuests = hostsGuests(listing.category);
  return (
    <article className="wm-listing">
      <CategoryArt
        category={listing.category}
        label={listing.city}
        photo={listing.photos[0]}
      />
      <div className="wm-listing-copy">
        <h2>
          <Link href={href}>{listing.title}</Link>
        </h2>
        <p className="ws-clamp">{listing.description}</p>
        <p>
          {seatsGuests && `Up to ${listing.capacity} guests`}
          {seatsGuests && listing.available !== undefined && " · "}
          {listing.available !== undefined &&
            availabilityText(listing.category, listing.available)}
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
