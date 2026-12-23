import { z } from "zod/v4";

import { and, desc, eq, inArray, ne, sql } from "@acme/db";
import {
  rentalBookings,
  rentalListings,
  weddingDeals,
  weddingShops,
} from "@acme/db/wedding-marketplace";

import type { Executor, MarketplaceResult } from "./service-shared";
import { availableUnits, liveCategories } from "./marketplace";
import { daySchema, MarketplaceError, reply } from "./service-shared";

/** Actions anyone can read without an account. */
export const catalogActions = ["marketplace", "product", "shops", "shop"];

const listingFields = {
  id: rentalListings.id,
  shopId: rentalListings.shopId,
  title: rentalListings.title,
  businessName: rentalListings.businessName,
  contact: rentalListings.contact,
  category: rentalListings.category,
  city: rentalListings.city,
  description: rentalListings.description,
  price: rentalListings.price,
  stock: rentalListings.stock,
  capacity: rentalListings.capacity,
  published: rentalListings.published,
  createdAt: rentalListings.createdAt,
};
const shopFields = {
  id: weddingShops.id,
  name: weddingShops.name,
  contact: weddingShops.contact,
  city: weddingShops.city,
  description: weddingShops.description,
  createdAt: weddingShops.createdAt,
};

/** Confirmed units (or agreed events) per listing on one day. */
export async function confirmedCounts(
  ids: string[],
  day: string,
  db: Executor,
) {
  if (!ids.length) return new Map<string, number>();
  const booked = await db
    .select({
      listingId: rentalBookings.listingId,
      quantity: sql<number>`coalesce(sum(${rentalBookings.quantity}),0)::integer`,
    })
    .from(rentalBookings)
    .where(
      and(
        inArray(rentalBookings.listingId, ids),
        eq(rentalBookings.day, day),
        eq(rentalBookings.status, "confirmed"),
      ),
    )
    .groupBy(rentalBookings.listingId);
  const agreed = await db
    .select({
      listingId: weddingDeals.listingId,
      quantity: sql<number>`count(*)::integer`,
    })
    .from(weddingDeals)
    .where(
      and(
        inArray(weddingDeals.listingId, ids),
        eq(weddingDeals.day, day),
        eq(weddingDeals.status, "accepted"),
      ),
    )
    .groupBy(weddingDeals.listingId);
  // A listing takes either reservations or deals, never both.
  return new Map([...booked, ...agreed].map((b) => [b.listingId, b.quantity]));
}
/** Without a day there is nothing to count, so `available` is left out. */
async function withAvailability<T extends { id: string; stock: number }>(
  listings: T[],
  day: string | null,
  db: Executor,
) {
  if (!day) return listings;
  const counts = await confirmedCounts(
    listings.map((l) => l.id),
    day,
    db,
  );
  return listings.map((l) => ({
    ...l,
    available: availableUnits(l.stock, counts.get(l.id) ?? 0),
  }));
}

export async function catalog(
  action: string,
  url: URL,
  db: Executor,
): Promise<MarketplaceResult> {
  const query = url.searchParams;
  // Forms submit empty fields, which mean the same as leaving them out.
  const param = (name: string) => {
    const value = query.get(name);
    return value === "" ? null : value;
  };
  const day = daySchema.nullable().parse(param("day"));
  if (action === "marketplace" || action === "shops") {
    const city = z
      .string()
      .trim()
      .max(100)
      .parse(query.get("city") ?? "");
    const category = z.enum(liveCategories).nullable().parse(param("category"));
    const filters = [
      eq(rentalListings.published, true),
      city ? sql`lower(${rentalListings.city}) = lower(${city})` : undefined,
      category ? eq(rentalListings.category, category) : undefined,
    ];
    if (action === "marketplace") {
      const listings = await db
        .select(listingFields)
        .from(rentalListings)
        .where(and(...filters))
        .orderBy(desc(rentalListings.createdAt))
        .limit(100);
      return reply({
        listings: await withAvailability(listings, day, db),
        day,
      });
    }
    // Ceremony places have their own pages, so they do not make a shop.
    const shops = await db
      .select({
        ...shopFields,
        categories: sql<
          string[]
        >`array_agg(distinct ${rentalListings.category})`,
        products: sql<number>`count(*)::integer`,
      })
      .from(weddingShops)
      .innerJoin(rentalListings, eq(rentalListings.shopId, weddingShops.id))
      .where(and(...filters, ne(rentalListings.category, "Venues")))
      .groupBy(weddingShops.id)
      .orderBy(desc(weddingShops.createdAt))
      .limit(100);
    return reply({ shops });
  }
  const id = z.uuid().parse(query.get("id"));
  if (action === "product") {
    const [row] = await db
      .select({ listing: listingFields, shop: shopFields })
      .from(rentalListings)
      .innerJoin(weddingShops, eq(rentalListings.shopId, weddingShops.id))
      .where(
        and(eq(rentalListings.id, id), eq(rentalListings.published, true)),
      );
    if (!row) throw new MarketplaceError(404, "This is no longer available.");
    const [listing] = await withAvailability([row.listing], day, db);
    return reply({ listing, shop: row.shop, day });
  }
  const [shop] = await db
    .select(shopFields)
    .from(weddingShops)
    .where(eq(weddingShops.id, id));
  const listings = await db
    .select(listingFields)
    .from(rentalListings)
    .where(
      and(eq(rentalListings.shopId, id), eq(rentalListings.published, true)),
    )
    .orderBy(desc(rentalListings.createdAt))
    .limit(100);
  if (!shop || !listings.length)
    throw new MarketplaceError(404, "Shop not found.");
  return reply({
    shop,
    listings: await withAvailability(listings, day, db),
    day,
  });
}
