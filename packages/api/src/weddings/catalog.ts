import { z } from "zod/v4";

import { and, desc, eq, inArray, sql } from "@acme/db";
import {
  rentalBookings,
  rentalListings,
  weddingDeals,
  weddingShops,
} from "@acme/db/wedding-marketplace";

import type { Executor, MarketplaceResult } from "./service-shared";
import {
  availableUnits,
  businessKinds,
  kindCategories,
  liveCategories,
} from "./marketplace";
import { withPhotos } from "./photos";
import { daySchema, MarketplaceError, reply } from "./service-shared";

/** Actions anyone can read without an account. */
export const catalogActions = ["marketplace", "product", "shops", "shop"];

export const listingFields = {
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
  kind: weddingShops.kind,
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
/** Adds photos, and what is left on a day. Without a day `available` is left out. */
export async function withDetails<T extends { id: string; stock: number }>(
  rows: T[],
  day: string | null,
  db: Executor,
): Promise<(T & { photos: string[]; available?: number })[]> {
  const listings = await withPhotos(rows, db);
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
    const kind = z.enum(businessKinds).nullable().parse(param("kind"));
    const filters = [
      eq(rentalListings.published, true),
      city ? sql`lower(${rentalListings.city}) = lower(${city})` : undefined,
      category ? eq(rentalListings.category, category) : undefined,
      kind
        ? inArray(rentalListings.category, [...kindCategories[kind]])
        : undefined,
    ];
    if (action === "marketplace") {
      const listings = await db
        .select(listingFields)
        .from(rentalListings)
        .where(and(...filters))
        .orderBy(desc(rentalListings.createdAt))
        .limit(100);
      return reply({
        listings: await withDetails(listings, day, db),
        day,
      });
    }
    // Places and performers have their own pages, so they do not make a shop.
    const shops = await db
      .select({
        ...shopFields,
        categories: sql<
          string[]
        >`array_agg(distinct ${rentalListings.category})`,
        products: sql<number>`count(*)::integer`,
        productIds: sql<
          string[]
        >`array_agg(${rentalListings.id} order by ${rentalListings.createdAt} desc)`,
      })
      .from(weddingShops)
      .innerJoin(rentalListings, eq(rentalListings.shopId, weddingShops.id))
      .where(
        and(
          ...filters,
          inArray(rentalListings.category, [...kindCategories.shop]),
        ),
      )
      .groupBy(weddingShops.id)
      .orderBy(desc(weddingShops.createdAt))
      .limit(100);
    const products = await withPhotos(
      shops.flatMap((shop) => shop.productIds.map((id) => ({ id }))),
      db,
    );
    const covers = new Map(products.map((p) => [p.id, p.photos[0]]));
    return reply({
      shops: shops.map(({ productIds, ...shop }) => ({
        ...shop,
        photo: productIds.map((id) => covers.get(id)).find(Boolean) ?? null,
      })),
    });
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
    const [listing] = await withDetails([row.listing], day, db);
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
    listings: await withDetails(listings, day, db),
    day,
  });
}
