import type { Metadata } from "next";
import Link from "next/link";

import { kindCategories } from "@acme/api/weddings/marketplace";

import type { SearchParams } from "../_lib/gateway";
import CategoryArt from "../_components/category-art";
import { readList, readQuery } from "../_lib/gateway";
import { RegisterPrompt } from "../../weddings/account-links";

export const metadata: Metadata = {
  title: "Wedding shops — Wedtopia",
  description:
    "Flower shops, caterers, pastry chefs, dress and costume rental and more.",
};
export default async function ShopsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const query = await readQuery(searchParams);
  const categories = kindCategories.shop;
  const category = categories.find((c) => c === query("category")) ?? "";
  const { data, error } = await readList("shops", {
    category,
    city: query("city"),
  });
  return (
    <>
      <h1>Shops for the details</h1>
      <RegisterPrompt kind="shop" />
      <form className="wm-search ws-two">
        <label>
          What are you looking for?
          <select name="category" defaultValue={category} key={category}>
            <option value="">All shops</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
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
        <button className="w-button w-dark">Search</button>
      </form>
      {error && (
        <p className="wm-status" role="alert">
          {error}
        </p>
      )}
      {data && !data.shops.length && (
        <div className="w-empty">
          <h2>No shops match yet.</h2>
          <p>Try another city or type of shop.</p>
        </div>
      )}
      <div className="wm-grid">
        {data?.shops.map((shop) => (
          <article className="wm-listing" key={shop.id}>
            <CategoryArt
              category={shop.categories[0] ?? ""}
              label={shop.city}
              photo={shop.photo}
            />
            <div className="wm-listing-copy">
              <h2>
                <Link href={`/shops/${shop.id}`}>{shop.name}</Link>
              </h2>
              {shop.description && (
                <p className="ws-clamp">{shop.description}</p>
              )}
              <p>{shop.categories.join(", ")}</p>
              <div className="wm-listing-bottom">
                <strong>
                  {shop.products} product{shop.products === 1 ? "" : "s"}
                </strong>
                <Link className="w-button w-dark" href={`/shops/${shop.id}`}>
                  Visit shop
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
