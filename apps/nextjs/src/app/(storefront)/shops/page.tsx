import type { Metadata } from "next";
import Link from "next/link";

import { kindCategories } from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import type { SearchParams } from "../_lib/gateway";
import * as ui from "~/app/_components/ui";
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
      <h1 className={ui.pageTitle}>Shops for the details</h1>
      <RegisterPrompt kind="shop" />
      <form className={ui.shortSearch}>
        <label className={ui.searchField}>
          What are you looking for?
          <select
            className={ui.searchInput}
            name="category"
            defaultValue={category}
            key={category}
          >
            <option value="">All shops</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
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
        <button className={ui.darkButton}>Search</button>
      </form>
      {error && (
        <p className={ui.status} role="alert">
          {error}
        </p>
      )}
      {data && !data.shops.length && (
        <div className={ui.empty}>
          <h2 className={ui.title}>No shops match yet.</h2>
          <p className="m-[15px]">Try another city or type of shop.</p>
        </div>
      )}
      <div className={ui.grid}>
        {data?.shops.map((shop) => (
          <article className={ui.card} key={shop.id}>
            <CategoryArt
              category={shop.categories[0] ?? ""}
              label={shop.city}
              photo={shop.photo}
            />
            <div className={ui.cardBody}>
              <h2 className={cn(ui.title, "wrap-anywhere")}>
                <Link href={`/shops/${shop.id}`}>{shop.name}</Link>
              </h2>
              {shop.description && (
                <p className={cn(ui.cardText, "line-clamp-3")}>
                  {shop.description}
                </p>
              )}
              <p className={ui.cardText}>{shop.categories.join(", ")}</p>
              <div className={ui.cardFooter}>
                <strong className="font-medium">
                  {shop.products} product{shop.products === 1 ? "" : "s"}
                </strong>
                <Link className={ui.cardButton} href={`/shops/${shop.id}`}>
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
