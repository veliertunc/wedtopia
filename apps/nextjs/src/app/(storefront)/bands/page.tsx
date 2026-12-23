import type { Metadata } from "next";

import { kindCategories } from "@acme/api/weddings/marketplace";

import type { SearchParams } from "../_lib/gateway";
import * as ui from "~/app/_components/ui";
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
      <h1 className={ui.pageTitle}>Bands and performers</h1>
      <RegisterPrompt kind="performer" />
      <form className={ui.search}>
        <label className={ui.searchField}>
          Wedding date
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
            defaultValue={query("city")}
          />
        </label>
        <label className={ui.searchField}>
          Type
          <select
            className={ui.searchInput}
            name="category"
            defaultValue={category}
            key={category}
          >
            <option value="">All performers</option>
            {kindCategories.performer.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button className={ui.darkButton}>Search</button>
      </form>
      {error && (
        <p className={ui.status} role="alert">
          {error}
        </p>
      )}
      {data && !data.listings.length && (
        <div className={ui.empty}>
          <h2 className={ui.title}>No performers match yet.</h2>
          <p className="m-[15px]">Try another city, date or type.</p>
        </div>
      )}
      <div className={ui.grid}>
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
