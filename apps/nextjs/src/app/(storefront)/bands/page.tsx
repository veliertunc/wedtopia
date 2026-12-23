import type { Metadata } from "next";

import { kindCategories } from "@acme/api/weddings/marketplace";

import type { SearchParams } from "../_lib/gateway";
import ListingCard from "../_components/listing-card";
import { readList, readQuery } from "../_lib/gateway";
import { RegisterPrompt } from "../../weddings/account-links";

export const metadata: Metadata = {
  title: "Wedding bands and performers — Wedtopia",
  description: "Book a band, DJ, solo musician or dancers for your wedding.",
};
export default async function BandsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const query = await readQuery(searchParams);
  const ceremonyDate = query("ceremonyDate");
  const category =
    kindCategories.performer.find((c) => c === query("category")) ?? "";
  const { data, error } = await readList("marketplace", {
    kind: "performer",
    category,
    day: ceremonyDate,
    city: query("city"),
  });
  const details = ceremonyDate
    ? `?${new URLSearchParams({ ceremonyDate }).toString()}`
    : "";
  return (
    <>
      <h1>Bands and performers</h1>
      <RegisterPrompt kind="performer" />
      <form className="wm-search">
        <label>
          Wedding date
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
            defaultValue={query("city")}
          />
        </label>
        <label>
          Type
          <select name="category" defaultValue={category} key={category}>
            <option value="">All performers</option>
            {kindCategories.performer.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button className="w-button w-dark">Search</button>
      </form>
      {error && (
        <p className="wm-status" role="alert">
          {error}
        </p>
      )}
      {data && !data.listings.length && (
        <div className="w-empty">
          <h2>No performers match yet.</h2>
          <p>Try another city, date or type.</p>
        </div>
      )}
      <div className="wm-grid">
        {data?.listings.map((act) => (
          <ListingCard
            key={act.id}
            listing={act}
            href={`/bands/${act.id}${details}`}
            action="View act"
          />
        ))}
      </div>
    </>
  );
}
