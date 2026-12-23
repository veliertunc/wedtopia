import { sql } from "drizzle-orm";
import {
  check,
  customType,
  index,
  pgTable,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user } from "./auth-schema";

/** A supplier's storefront. Listings created under the same business name share one. */
export const weddingShops = pgTable(
  "wedding_shops",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    ownerId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    // What the business mainly offers: rents places, performs, or sells.
    kind: t
      .text()
      .$type<"place" | "performer" | "shop">()
      .default("shop")
      .notNull(),
    name: t.text().notNull(),
    contact: t.text().notNull(),
    city: t.text().notNull(),
    description: t.text().default("").notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (t) => [
    uniqueIndex("wedding_shop_owner_name").on(t.ownerId, t.name),
    check("wedding_shop_kind", sql`${t.kind} IN ('place','performer','shop')`),
  ],
);
export const rentalListings = pgTable(
  "wedding_rental_listings",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    ownerId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    shopId: t
      .uuid()
      .notNull()
      .references(() => weddingShops.id, { onDelete: "restrict" }),
    title: t.text().notNull(),
    businessName: t.text().notNull(),
    contact: t.text().notNull(),
    category: t.text().notNull(),
    city: t.text().notNull(),
    description: t.text().notNull(),
    price: t.integer().notNull(),
    stock: t.integer().notNull(),
    capacity: t.integer().notNull(),
    published: t.boolean().default(false).notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (t) => [
    check("listing_price_positive", sql`${t.price} > 0`),
    check("listing_stock_positive", sql`${t.stock} > 0`),
    check("listing_capacity_positive", sql`${t.capacity} > 0`),
    index("listing_discovery").on(t.published, t.city),
    index("listing_shop").on(t.shopId),
  ],
);
const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });
/** Product photos, already resized by the browser. The lowest position is the cover. */
export const weddingPhotos = pgTable(
  "wedding_photos",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    listingId: t
      .uuid()
      .notNull()
      .references(() => rentalListings.id, { onDelete: "cascade" }),
    position: t.integer().notNull(),
    type: t.text().notNull(),
    data: bytea().notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (t) => [index("wedding_photo_listing").on(t.listingId, t.position)],
);
export const rentalBookings = pgTable(
  "wedding_rental_bookings",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    listingId: t
      .uuid()
      .notNull()
      .references(() => rentalListings.id, { onDelete: "restrict" }),
    renterId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    idempotencyKey: t.uuid().notNull(),
    day: t.date({ mode: "string" }).notNull(),
    quantity: t.integer().notNull(),
    unitPrice: t.integer().notNull(),
    total: t.integer().notNull(),
    title: t.text().notNull(),
    businessName: t.text().notNull(),
    contact: t.text().notNull(),
    note: t.text().notNull(),
    // Orders (flowers) are delivered; day rentals leave these empty.
    deliveryAddress: t.text(),
    deliveryTime: t.text(),
    status: t.text().default("pending").notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (t) => [
    uniqueIndex("rental_booking_idempotency").on(t.renterId, t.idempotencyKey),
    index("rental_booking_day").on(t.listingId, t.day, t.status),
    check("rental_booking_quantity", sql`${t.quantity} > 0`),
    check(
      "rental_booking_amount",
      sql`${t.total} = ${t.unitPrice} * ${t.quantity} AND ${t.unitPrice} > 0`,
    ),
    check(
      "rental_booking_status",
      sql`${t.status} IN ('pending','confirmed','declined','cancelled')`,
    ),
  ],
);

// Negotiated services (catering, pastry). `amount` is the latest proposed total.
// `revision` increases with every step so nobody can accept terms they have not seen.
export const weddingDeals = pgTable(
  "wedding_deals",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    listingId: t
      .uuid()
      .notNull()
      .references(() => rentalListings.id, { onDelete: "restrict" }),
    renterId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    idempotencyKey: t.uuid().notNull(),
    day: t.date({ mode: "string" }).notNull(),
    guests: t.integer().notNull(),
    brief: t.text().notNull(),
    title: t.text().notNull(),
    businessName: t.text().notNull(),
    contact: t.text().notNull(),
    amount: t.integer(),
    status: t.text().default("requested").notNull(),
    revision: t.integer().default(1).notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (t) => [
    uniqueIndex("wedding_deal_idempotency").on(t.renterId, t.idempotencyKey),
    index("wedding_deal_day").on(t.listingId, t.day, t.status),
    check("wedding_deal_guests", sql`${t.guests} > 0`),
    check(
      "wedding_deal_amount",
      sql`(${t.amount} IS NULL OR ${t.amount} > 0) AND (${t.status} NOT IN ('offered','countered','accepted') OR ${t.amount} IS NOT NULL)`,
    ),
    check(
      "wedding_deal_status",
      sql`${t.status} IN ('requested','offered','countered','accepted','declined','cancelled')`,
    ),
  ],
);
export const weddingDealEvents = pgTable(
  "wedding_deal_events",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    dealId: t
      .uuid()
      .notNull()
      .references(() => weddingDeals.id, { onDelete: "cascade" }),
    revision: t.integer().notNull(),
    actor: t.text().notNull(),
    action: t.text().notNull(),
    amount: t.integer(),
    message: t.text().notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (t) => [uniqueIndex("wedding_deal_event_revision").on(t.dealId, t.revision)],
);
