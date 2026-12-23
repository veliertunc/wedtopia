import { z } from "zod/v4";

import { and, desc, eq, inArray, ne, sql } from "@acme/db";
import { user } from "@acme/db/schema";
import {
  rentalBookings,
  rentalListings,
  weddingDeals,
  weddingShops,
} from "@acme/db/wedding-marketplace";

import type { Database, MarketplaceResult } from "./service-shared";
import { supplierDeals } from "./deals";
import { businessKinds, liveCategories } from "./marketplace";
import { addPhoto, arrangePhotos, withPhotos } from "./photos";
import { MarketplaceError, reply, today } from "./service-shared";

/** Actions for people who run a shop. */
export const shopActions = [
  "supplier",
  "shop-register",
  "shop-profile",
  "listing",
  "photo-add",
  "photo-order",
];

const profileFields = {
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(20).max(2000),
  contact: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(100),
};
const productFields = {
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(20).max(2000),
  city: z.string().trim().min(2).max(100),
  price: z.number().int().min(1).max(10000000),
  stock: z.number().int().min(1).max(10000),
  capacity: z.number().int().min(1).max(10000),
};

/** Turns a new account into a shop account by opening its shop. */
async function register(userId: string, body: unknown, db: Database) {
  const input = z
    .object({
      kind: z.enum(businessKinds).default("shop"),
      ...profileFields,
    })
    .parse(body);
  return db.transaction(async (tx) => {
    // Locking the account makes a double click open one shop, not two.
    await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, userId))
      .for("update");
    const [existing] = await tx
      .select()
      .from(weddingShops)
      .where(eq(weddingShops.ownerId, userId));
    if (existing?.name === input.name) return reply({ shop: existing });
    if (existing)
      throw new MarketplaceError(409, "This account already has a business.");
    const [booking] = await tx
      .select({ id: rentalBookings.id })
      .from(rentalBookings)
      .where(eq(rentalBookings.renterId, userId))
      .limit(1);
    const [deal] = await tx
      .select({ id: weddingDeals.id })
      .from(weddingDeals)
      .where(eq(weddingDeals.renterId, userId))
      .limit(1);
    if (booking || deal)
      throw new MarketplaceError(
        409,
        "This account has wedding requests. Sign out and register your business with another email address.",
      );
    const [shop] = await tx
      .insert(weddingShops)
      .values({ ...input, ownerId: userId })
      .returning();
    return reply({ shop }, 201);
  });
}

async function updateProfile(userId: string, body: unknown, db: Database) {
  const { id, ...profile } = z
    .object({
      id: z.uuid(),
      kind: z.enum(businessKinds).optional(),
      ...profileFields,
    })
    .parse(body);
  return db.transaction(async (tx) => {
    const [before] = await tx
      .select()
      .from(weddingShops)
      .where(and(eq(weddingShops.id, id), eq(weddingShops.ownerId, userId)))
      .for("update");
    if (!before)
      throw new MarketplaceError(404, "Shop not found in your account.");
    const [sameName] = await tx
      .select({ id: weddingShops.id })
      .from(weddingShops)
      .where(
        and(
          eq(weddingShops.ownerId, userId),
          eq(weddingShops.name, profile.name),
          ne(weddingShops.id, id),
        ),
      );
    if (sameName)
      throw new MarketplaceError(
        409,
        "You already have a shop with this name.",
      );
    const [shop] = await tx
      .update(weddingShops)
      .set(profile)
      .where(eq(weddingShops.id, id))
      .returning();
    // Products show the shop's name and contact. Past requests keep theirs.
    await tx
      .update(rentalListings)
      .set({ businessName: profile.name, contact: profile.contact })
      .where(eq(rentalListings.shopId, id));
    return reply({ shop });
  });
}

const productCommand = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("create"),
    shopId: z.uuid(),
    category: z.enum(liveCategories),
    publish: z.boolean().default(false),
    ...productFields,
    city: productFields.city.optional(),
  }),
  // The category decides how requests work, so it stays fixed.
  z.object({ operation: z.literal("update"), id: z.uuid(), ...productFields }),
  z.object({
    operation: z.enum(["publish", "archive"]),
    ids: z.array(z.uuid()).min(1).max(100),
  }),
  z.object({ operation: z.literal("delete"), id: z.uuid() }),
]);
async function changeProduct(userId: string, body: unknown, db: Database) {
  const command = productCommand.parse(body);
  const missing = () =>
    new MarketplaceError(404, "Product not found in your shop.");
  if (command.operation === "create") {
    const { operation: _, publish, shopId, city, ...values } = command;
    const [shop] = await db
      .select()
      .from(weddingShops)
      .where(
        and(eq(weddingShops.id, shopId), eq(weddingShops.ownerId, userId)),
      );
    if (!shop)
      throw new MarketplaceError(404, "Shop not found in your account.");
    const [listing] = await db
      .insert(rentalListings)
      .values({
        ...values,
        shopId,
        ownerId: userId,
        businessName: shop.name,
        contact: shop.contact,
        city: city ?? shop.city,
        published: publish,
      })
      .returning();
    return reply({ listing }, 201);
  }
  if (command.operation === "update") {
    const { operation: _, id, ...values } = command;
    const [listing] = await db
      .update(rentalListings)
      .set(values)
      .where(and(eq(rentalListings.id, id), eq(rentalListings.ownerId, userId)))
      .returning();
    if (!listing) throw missing();
    return reply({ listing });
  }
  if (command.operation === "delete")
    return db.transaction(async (tx) => {
      // The lock holds back new requests until the product is gone.
      const [listing] = await tx
        .select({ id: rentalListings.id })
        .from(rentalListings)
        .where(
          and(
            eq(rentalListings.id, command.id),
            eq(rentalListings.ownerId, userId),
          ),
        )
        .for("update");
      if (!listing) throw missing();
      const [booking] = await tx
        .select({ id: rentalBookings.id })
        .from(rentalBookings)
        .where(eq(rentalBookings.listingId, listing.id))
        .limit(1);
      const [deal] = await tx
        .select({ id: weddingDeals.id })
        .from(weddingDeals)
        .where(eq(weddingDeals.listingId, listing.id))
        .limit(1);
      if (booking || deal)
        throw new MarketplaceError(
          409,
          "Couples have already requested this, so it cannot be deleted. Hide it instead.",
        );
      await tx.delete(rentalListings).where(eq(rentalListings.id, listing.id));
      return reply({ deleted: listing.id });
    });
  const ids = [...new Set(command.ids)];
  return db.transaction(async (tx) => {
    const listings = await tx
      .update(rentalListings)
      .set({ published: command.operation === "publish" })
      .where(
        and(
          inArray(rentalListings.id, ids),
          eq(rentalListings.ownerId, userId),
        ),
      )
      .returning();
    if (listings.length !== ids.length) throw missing();
    return reply({ listings });
  });
}

/** Everything the shop dashboard shows. */
async function dashboard(userId: string, db: Database) {
  const shops = await db
    .select()
    .from(weddingShops)
    .where(eq(weddingShops.ownerId, userId))
    .orderBy(desc(weddingShops.createdAt));
  const listings = await db
    .select()
    .from(rentalListings)
    .where(eq(rentalListings.ownerId, userId))
    .orderBy(desc(rentalListings.createdAt))
    .limit(500);
  // Requests that still matter come first, so the limit only trims history.
  const bookings = await db
    .select({ booking: rentalBookings, name: user.name, email: user.email })
    .from(rentalBookings)
    .innerJoin(rentalListings, eq(rentalBookings.listingId, rentalListings.id))
    .innerJoin(user, eq(rentalBookings.renterId, user.id))
    .where(eq(rentalListings.ownerId, userId))
    .orderBy(
      desc(sql`${rentalBookings.status} = 'pending'`),
      desc(
        sql`${rentalBookings.status} = 'confirmed' and ${rentalBookings.day} >= ${today()}`,
      ),
      desc(rentalBookings.createdAt),
    )
    .limit(200);
  const [rented] = await db
    .select({
      total: sql<number>`coalesce(sum(${rentalBookings.total}), 0)::double precision`,
    })
    .from(rentalBookings)
    .innerJoin(rentalListings, eq(rentalBookings.listingId, rentalListings.id))
    .where(
      and(
        eq(rentalListings.ownerId, userId),
        eq(rentalBookings.status, "confirmed"),
      ),
    );
  const [agreed] = await db
    .select({
      total: sql<number>`coalesce(sum(${weddingDeals.amount}), 0)::double precision`,
    })
    .from(weddingDeals)
    .innerJoin(rentalListings, eq(weddingDeals.listingId, rentalListings.id))
    .where(
      and(
        eq(rentalListings.ownerId, userId),
        eq(weddingDeals.status, "accepted"),
      ),
    );
  return reply({
    shops,
    listings: await withPhotos(listings, db),
    bookings: bookings.map(({ booking, name, email }) => ({
      ...booking,
      customer: { name, email: booking.status === "confirmed" ? email : null },
    })),
    deals: await supplierDeals(userId, db),
    confirmedTotal: (rented?.total ?? 0) + (agreed?.total ?? 0),
  });
}

export async function shopService(
  action: string,
  userId: string,
  body: unknown,
  db: Database,
): Promise<MarketplaceResult> {
  if (action === "supplier") return dashboard(userId, db);
  if (action === "shop-register") return register(userId, body, db);
  if (action === "shop-profile") return updateProfile(userId, body, db);
  if (action === "photo-add") return addPhoto(userId, body, db);
  if (action === "photo-order") return arrangePhotos(userId, body, db);
  return changeProduct(userId, body, db);
}
