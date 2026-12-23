import Link from "next/link";

import { money } from "@acme/api/weddings/domain";
import { hostsGuests, priceUnit } from "@acme/api/weddings/marketplace";

import type { BookableProps } from "../_lib/bookable";
import type { BookableKind } from "../_lib/sections";
import * as ui from "~/app/_components/ui";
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
      <Link className={ui.textLink} href={section.path}>
        ← {section.all}
      </Link>
      <div className="mt-5 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-[45px] max-[900px]:grid-cols-1 max-[900px]:gap-5">
        {listing.photos.length ? (
          <PhotoGallery photos={listing.photos} title={listing.title} />
        ) : (
          <CategoryArt
            category={listing.category}
            label={listing.city}
            className="h-auto min-h-[240px] rounded-[8px] max-[900px]:min-h-[160px]"
          />
        )}
        <div>
          <h1 className={ui.pageTitle}>{listing.title}</h1>
          <p className={ui.bodyText}>{listing.description}</p>
          <dl className="border-line my-[25px] border-t">
            <div className="border-line flex gap-5 border-b py-3">
              <dt className="text-soft w-20 shrink-0">Price</dt>
              <dd className="min-w-0 wrap-anywhere">
                {money(listing.price)} {priceUnit(listing.category)}
              </dd>
            </div>
            <div className="border-line flex gap-5 border-b py-3">
              {hostsGuests(listing.category) ? (
                <>
                  <dt className="text-soft w-20 shrink-0">Guests</dt>
                  <dd className="min-w-0 wrap-anywhere">
                    Up to {listing.capacity}
                  </dd>
                </>
              ) : (
                <>
                  <dt className="text-soft w-20 shrink-0">Type</dt>
                  <dd className="min-w-0 wrap-anywhere">{listing.category}</dd>
                </>
              )}
            </div>
            <div className="border-line flex gap-5 border-b py-3">
              <dt className="text-soft w-20 shrink-0">City</dt>
              <dd className="min-w-0 wrap-anywhere">{listing.city}</dd>
            </div>
            <div className="border-line flex gap-5 border-b py-3">
              <dt className="text-soft w-20 shrink-0">{section.owner}</dt>
              <dd className="min-w-0 wrap-anywhere">
                <Link href={`/shops/${shop.id}`}>{shop.name}</Link> ·{" "}
                {listing.contact}
              </dd>
            </div>
          </dl>
          <form
            action={`${section.path}/${listing.id}/book`}
            className="flex flex-wrap items-end gap-[15px]"
          >
            <label className="flex flex-col gap-[7px]">
              {section.date}
              <input
                className="border-frame bg-cream shadow-field rounded-[4px] border p-[13px]"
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
            <button className={ui.darkButton}>{section.book}</button>
          </form>
        </div>
      </div>
    </>
  );
}
