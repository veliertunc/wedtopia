import type { Metadata } from "next";

import type { SearchParams } from "../_lib/gateway";
import * as ui from "~/app/_components/ui";
import ListingCard from "../_components/listing-card";
import { readList, readQuery } from "../_lib/gateway";
import { RegisterPrompt } from "../../weddings/account-links";

export const metadata: Metadata = {
  title: "Ceremony places — Wedtopia",
  description: "Find a place to rent for your wedding ceremony.",
};
export default async function PlacesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const query = await readQuery(searchParams);
  const ceremonyDate = query("ceremonyDate");
  const city = query("city");
  const guests = query("guests");
  const { data, error } = await readList("marketplace", {
    category: "Venues",
    day: ceremonyDate,
    city,
  });
  const places = (data?.listings ?? []).filter(
    (place) => place.capacity >= (Number(guests) || 0),
  );
  const details = new URLSearchParams(
    Object.entries({ ceremonyDate, guests }).filter(([, value]) => value),
  ).toString();
  return (
    <>
      <h1 className={ui.pageTitle}>Places for your ceremony</h1>
      <RegisterPrompt kind="place" />
      <form className={ui.search}>
        <label className={ui.searchField}>
          Ceremony date
          <input
            className={ui.searchInput}
            type="date"
            name="ceremonyDate"
            min={new Date().toISOString().slice(0, 10)}
            defaultValue={ceremonyDate}
          />
        </label>
        <label className={ui.searchField}>
          City
          <input
            className={ui.searchInput}
            name="city"
            maxLength={100}
            placeholder="All cities"
            defaultValue={city}
          />
        </label>
        <label className={ui.searchField}>
          Guests
          <input
            className={ui.searchInput}
            type="number"
            name="guests"
            min={1}
            max={10000}
            placeholder="Any number"
            defaultValue={guests}
          />
        </label>
        <button className={ui.darkButton}>Search</button>
      </form>
      {error && (
        <p className={ui.status} role="alert">
          {error}
        </p>
      )}
      {data && !places.length && (
        <div className={ui.empty}>
          <h2 className={ui.title}>No places match yet.</h2>
          <p className="m-[15px]">Try another city, date or guest count.</p>
        </div>
      )}
      <div className={ui.grid}>
        {places.map((place) => (
          <ListingCard
            key={place.id}
            listing={place}
            href={`/places/${place.id}${details && `?${details}`}`}
            action="View place"
          />
        ))}
      </div>
    </>
  );
}
