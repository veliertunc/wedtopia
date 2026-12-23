import type { Metadata } from "next";
import Link from "next/link";

import { serviceKind } from "@acme/api/weddings/marketplace";

import ListingCard from "../../_components/listing-card";
import { readShop } from "../../_lib/gateway";

interface Props {
  params: Promise<{ shopId: string }>;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shop } = await readShop((await params).shopId);
  return {
    title: `${shop.name} — Wedtopia`,
    description: shop.description.slice(0, 160) || undefined,
  };
}
export default async function ShopPage({ params }: Props) {
  const { shop, listings } = await readShop((await params).shopId);
  const products = listings.filter((l) => l.category !== "Venues");
  const places = listings.filter((l) => l.category === "Venues");
  return (
    <>
      <Link className="w-link" href="/shops">
        ← All shops
      </Link>
      <h1>{shop.name}</h1>
      {shop.description && <p className="ws-text">{shop.description}</p>}
      <p className="ws-text">
        {shop.city} · {shop.contact}
      </p>
      {products.length > 0 && (
        <section>
          <h2>Products and services</h2>
          <div className="wm-grid">
            {products.map((product) => (
              <ListingCard
                key={product.id}
                listing={product}
                href={`/shops/${shop.id}/products/${product.id}/purchase`}
                action={
                  serviceKind(product.category) === "deal"
                    ? "Ask for an offer"
                    : "Choose"
                }
              />
            ))}
          </div>
        </section>
      )}
      {places.length > 0 && (
        <section>
          <h2>Places</h2>
          <div className="wm-grid">
            {places.map((place) => (
              <ListingCard
                key={place.id}
                listing={place}
                href={`/places/${place.id}`}
                action="View place"
              />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
