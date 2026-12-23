import Link from "next/link";

import type { LiveRental } from "@acme/api/weddings/marketplace";
import { money } from "@acme/api/weddings/domain";
import {
  availabilityText,
  hostsGuests,
  priceUnit,
} from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";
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
    <article className={ui.card}>
      <CategoryArt
        category={listing.category}
        label={listing.city}
        photo={listing.photos[0]}
      />
      <div className={ui.cardBody}>
        <h2 className={cn(ui.title, "wrap-anywhere")}>
          <Link href={href}>{listing.title}</Link>
        </h2>
        <p className={cn(ui.cardText, "line-clamp-3")}>{listing.description}</p>
        <p className={ui.cardText}>
          {seatsGuests && `Up to ${listing.capacity} guests`}
          {seatsGuests && listing.available !== undefined && " · "}
          {listing.available !== undefined &&
            availabilityText(listing.category, listing.available)}
        </p>
        <div className={ui.cardFooter}>
          <strong className="font-medium">
            {money(listing.price)}{" "}
            <small className="text-soft block text-[12px]">
              {priceUnit(listing.category)}
            </small>
          </strong>
          <Link className={ui.cardButton} href={href}>
            {action}
          </Link>
        </div>
      </div>
    </article>
  );
}
