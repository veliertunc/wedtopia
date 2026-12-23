import type { Metadata } from "next";

import type { SearchParams } from "../_lib/gateway";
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
      <h1>Places for your ceremony</h1>
      <RegisterPrompt kind="place" />
      <form className="wm-search">
        <label>
          Ceremony date
          <input
            type="date"
            name="ceremonyDate"
            min={new Date().toISOString().slice(0, 10)}
            defaultValue={ceremonyDate}
          />
        </label>
        <label>
          City
          <input
            name="city"
            maxLength={100}
            placeholder="All cities"
            defaultValue={city}
          />
        </label>
        <label>
          Guests
          <input
            type="number"
            name="guests"
            min={1}
            max={10000}
            placeholder="Any number"
            defaultValue={guests}
          />
        </label>
        <button className="w-button w-dark">Search</button>
      </form>
      {error && (
        <p className="wm-status" role="alert">
          {error}
        </p>
      )}
      {data && !places.length && (
        <div className="w-empty">
          <h2>No places match yet.</h2>
          <p>Try another city, date or guest count.</p>
        </div>
      )}
      <div className="wm-grid">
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
