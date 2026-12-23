import type { Metadata } from "next";
import Link from "next/link";

import { money } from "@acme/api/weddings/domain";
import { priceUnit } from "@acme/api/weddings/marketplace";

import type { SearchParams } from "../../_lib/gateway";
import CategoryArt from "../../_components/category-art";
import PhotoGallery from "../../_components/photo-gallery";
import { readQuery } from "../../_lib/gateway";
import { readPlace } from "../../_lib/place";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { listing } = await readPlace((await params).id);
  return {
    title: `${listing.title} — Wedtopia`,
    description: listing.description.slice(0, 160),
  };
}
export default async function PlacePage({ params, searchParams }: Props) {
  const { listing, shop } = await readPlace((await params).id);
  const query = await readQuery(searchParams);
  return (
    <>
      <Link className="w-link" href="/places">
        ← All places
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
              <dt>Guests</dt>
              <dd>Up to {listing.capacity}</dd>
            </div>
            <div>
              <dt>City</dt>
              <dd>{listing.city}</dd>
            </div>
            <div>
              <dt>Host</dt>
              <dd>
                {shop.name} · {listing.contact}
              </dd>
            </div>
          </dl>
          <form action={`/places/${listing.id}/book`} className="ws-book">
            <label>
              Ceremony date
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
            <button className="w-button w-dark">Book this place</button>
          </form>
        </div>
      </div>
    </>
  );
}
