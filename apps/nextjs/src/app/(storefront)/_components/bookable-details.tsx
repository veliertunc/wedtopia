import Link from "next/link";

import { money } from "@acme/api/weddings/domain";
import { hostsGuests, priceUnit } from "@acme/api/weddings/marketplace";

import type { BookableProps } from "../_lib/bookable";
import type { BookableKind } from "../_lib/sections";
import { readBookable } from "../_lib/bookable";
import { readQuery } from "../_lib/gateway";
import { sections } from "../_lib/sections";
import CategoryArt from "./category-art";
import PhotoGallery from "./photo-gallery";

/** The page about one place or performer. */
export default async function BookableDetails({
  kind,
  ...props
}: BookableProps & { kind: BookableKind }) {
  const { listing, shop } = await readBookable(props, kind);
  const query = await readQuery(props.searchParams);
  const section = sections[kind];
  return (
    <>
      <Link className="w-link" href={section.path}>
        ← {section.all}
      </Link>
      <div className="ws-detail">
        {listing.photos.length ? (
          <PhotoGallery photos={listing.photos} title={listing.title} />
        ) : (
          <CategoryArt category={listing.category} label={listing.city} />
        )}
        <div>
          <h1>{listing.title}</h1>
          <p className="ws-text">{listing.description}</p>
          <dl className="ws-facts">
            <div>
              <dt>Price</dt>
              <dd>
                {money(listing.price)} {priceUnit(listing.category)}
              </dd>
            </div>
            <div>
              {hostsGuests(listing.category) ? (
                <>
                  <dt>Guests</dt>
                  <dd>Up to {listing.capacity}</dd>
                </>
              ) : (
                <>
                  <dt>Type</dt>
                  <dd>{listing.category}</dd>
                </>
              )}
            </div>
            <div>
              <dt>City</dt>
              <dd>{listing.city}</dd>
            </div>
            <div>
              <dt>{section.owner}</dt>
              <dd>
                <Link href={`/shops/${shop.id}`}>{shop.name}</Link> ·{" "}
                {listing.contact}
              </dd>
            </div>
          </dl>
          <form
            action={`${section.path}/${listing.id}/book`}
            className="ws-book"
          >
            <label>
              {section.date}
              <input
                type="date"
                name="ceremonyDate"
                required
                min={new Date().toISOString().slice(0, 10)}
                defaultValue={query("ceremonyDate")}
              />
            </label>
            {query("guests") && (
              <input type="hidden" name="guests" value={query("guests")} />
            )}
            <button className="w-button w-dark">{section.book}</button>
          </form>
        </div>
      </div>
    </>
  );
}
