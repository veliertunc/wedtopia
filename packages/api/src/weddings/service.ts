import { z } from "zod/v4";

import { and, desc, eq, sql } from "@acme/db";
import { db as defaultDatabase } from "@acme/db/client";
import { user } from "@acme/db/schema";
import {
  rentalBookings,
  rentalListings,
  weddingShops,
} from "@acme/db/wedding-marketplace";

import type { BookingStatus } from "./marketplace";
import type { Database, Executor, MarketplaceResult } from "./service-shared";
import { catalog, catalogActions, confirmedCounts } from "./catalog";
import {
  dealMarketplace,
  dealRequestSchema,
  requestDeal,
  supplierDeals,
} from "./deals";
import {
  availableUnits,
  bookingTotal,
  canTransition,
  liveCategories,
  maxCartItems,
  serviceKind,
} from "./marketplace";
import { daySchema, MarketplaceError, reply } from "./service-shared";

export { catalogActions } from "./catalog";
export { MarketplaceError, type MarketplaceResult } from "./service-shared";

const reservationSchema = z.object({
  listingId: z.uuid(),
  day: daySchema,
  quantity: z.number().int().min(1).max(10000),
  note: z.string().trim().max(1000).default(""),
  deliveryAddress: z.string().trim().min(5).max(300).nullish(),
  deliveryTime: z.iso.time({ precision: -1 }).nullish(),
  idempotencyKey: z.uuid(),
});

async function reserve(userId: string, body: unknown, db: Executor) {
  const input = reservationSchema.parse(body);
  const deliveryAddress = input.deliveryAddress ?? null;
  const deliveryTime = input.deliveryTime ?? null;
  const sameRequest = (booking: typeof rentalBookings.$inferSelect) =>
    booking.listingId === input.listingId &&
    booking.day === input.day &&
    booking.quantity === input.quantity &&
    booking.note === input.note &&
    booking.deliveryAddress === deliveryAddress &&
    booking.deliveryTime === deliveryTime;
  const [existing] = await db
    .select()
    .from(rentalBookings)
    .where(
      and(
        eq(rentalBookings.renterId, userId),
        eq(rentalBookings.idempotencyKey, input.idempotencyKey),
      ),
    );
  if (existing) {
    if (!sameRequest(existing))
      throw new MarketplaceError(
        409,
        "This request key was already used for different rental details.",
      );
    return { booking: existing, created: false };
  }
  const [listing] = await db
    .select()
    .from(rentalListings)
    .where(
      and(
        eq(rentalListings.id, input.listingId),
        eq(rentalListings.published, true),
      ),
    );
  if (!listing)
    throw new MarketplaceError(404, "This rental is no longer published.");
  if (listing.ownerId === userId)
    throw new MarketplaceError(400, "You cannot request your own rental.");
  const kind = serviceKind(listing.category);
  if (kind === "deal")
    throw new MarketplaceError(
      400,
      "This service is priced by agreement. Request an offer instead.",
    );
  if (kind === "order" && (!deliveryAddress || !deliveryTime))
    throw new MarketplaceError(
      400,
      "Add a delivery address and time for your flowers.",
    );
  const confirmed = await confirmedCounts([listing.id], input.day, db);
  if (
    input.quantity >
    availableUnits(listing.stock, confirmed.get(listing.id) ?? 0)
  )
    throw new MarketplaceError(409, "There is not enough left for this date.");
  if (listing.price * input.quantity > 2000000000)
    throw new MarketplaceError(
      400,
      "This request exceeds the supported rental amount.",
    );
  const total = bookingTotal(listing.price, input.quantity);
  await db
    .insert(rentalBookings)
    .values({
      listingId: listing.id,
      renterId: userId,
      idempotencyKey: input.idempotencyKey,
      day: input.day,
      quantity: input.quantity,
      unitPrice: listing.price,
      total,
      title: listing.title,
      businessName: listing.businessName,
      contact: listing.contact,
      note: input.note,
      deliveryAddress,
      deliveryTime,
    })
    .onConflictDoNothing();
  const [booking] = await db
    .select()
    .from(rentalBookings)
    .where(
      and(
        eq(rentalBookings.renterId, userId),
        eq(rentalBookings.idempotencyKey, input.idempotencyKey),
      ),
    );
  if (!booking || !sameRequest(booking))
    throw new MarketplaceError(
      409,
      "This request key is already in use. Refresh your requests before retrying.",
    );
  return { booking, created: true };
}

const checkoutSchema = z.object({
  /** The fixed-price total on screen, so nobody orders at a different price. */
  expectedTotal: z.number().int().min(0),
  items: z
    .array(
      z.discriminatedUnion("type", [
        reservationSchema.extend({ type: z.literal("booking") }),
        dealRequestSchema.extend({ type: z.literal("deal") }),
      ]),
    )
    .min(1)
    .max(maxCartItems),
});
/** Sends the whole cart or nothing. Repeating the same cart returns the same orders. */
async function checkout(userId: string, body: unknown, db: Database) {
  const input = checkoutSchema.parse(body);
  const result = await db.transaction(async (tx) => {
    const bookings: (typeof rentalBookings.$inferSelect)[] = [];
    const deals: Awaited<ReturnType<typeof requestDeal>>["deal"][] = [];
    for (const item of input.items) {
      try {
        if (item.type === "deal")
          deals.push((await requestDeal(userId, item, tx)).deal);
        else bookings.push((await reserve(userId, item, tx)).booking);
      } catch (error) {
        if (!(error instanceof MarketplaceError)) throw error;
        const [listing] = await tx
          .select({ title: rentalListings.title })
          .from(rentalListings)
          .where(eq(rentalListings.id, item.listingId));
        throw new MarketplaceError(
          error.status,
          `${listing?.title ?? "An item"} (${item.day}): ${error.message}`,
        );
      }
    }
    const total = bookings.reduce((sum, b) => sum + b.total, 0);
    if (total !== input.expectedTotal)
      throw new MarketplaceError(
        409,
        "A price in your cart is out of date. Remove the item and add it again.",
      );
    return { bookings, deals, total };
  });
  return reply(result, 201);
}

export async function marketplace(
  action: string,
  userId: string | null,
  body: unknown,
  url: URL,
  database: typeof defaultDatabase = defaultDatabase,
): Promise<MarketplaceResult> {
  const db = database;
  if (catalogActions.includes(action)) return catalog(action, url, db);
  if (!userId)
    throw new MarketplaceError(
      401,
      "Sign in to your account to manage rentals.",
    );
  if (action === "supplier") {
    const listings = await db
      .select()
      .from(rentalListings)
      .where(eq(rentalListings.ownerId, userId))
      .orderBy(desc(rentalListings.createdAt))
      .limit(100);
    const bookings = listings.length
      ? await db
          .select({
            booking: rentalBookings,
            name: user.name,
            email: user.email,
          })
          .from(rentalBookings)
          .innerJoin(
            rentalListings,
            eq(rentalBookings.listingId, rentalListings.id),
          )
          .innerJoin(user, eq(rentalBookings.renterId, user.id))
          .where(eq(rentalListings.ownerId, userId))
          .orderBy(desc(rentalBookings.createdAt))
          .limit(100)
      : [];
    return reply({
      shops: await db
        .select()
        .from(weddingShops)
        .where(eq(weddingShops.ownerId, userId))
        .orderBy(desc(weddingShops.createdAt)),
      listings,
      bookings: bookings.map(({ booking, name, email }) => ({
        ...booking,
        customer: {
          name,
          email: booking.status === "confirmed" ? email : null,
        },
      })),
      deals: await supplierDeals(userId, db),
    });
  }
  if (action === "bookings")
    return reply({
      bookings: await db
        .select()
        .from(rentalBookings)
        .where(eq(rentalBookings.renterId, userId))
        .orderBy(desc(rentalBookings.createdAt))
        .limit(100),
    });
  if (["deals", "deal-request", "deal-decision"].includes(action))
    return dealMarketplace(action, userId, body, db);
  if (action === "shop-profile") {
    const { id, ...profile } = z
      .object({
        id: z.uuid(),
        description: z.string().trim().min(20).max(2000),
        contact: z.string().trim().min(3).max(200),
        city: z.string().trim().min(2).max(100),
      })
      .parse(body);
    const [shop] = await db
      .update(weddingShops)
      .set(profile)
      .where(and(eq(weddingShops.id, id), eq(weddingShops.ownerId, userId)))
      .returning();
    if (!shop)
      throw new MarketplaceError(404, "Shop not found in your account.");
    return reply({ shop });
  }
  if (action === "listing") {
    const command = z
      .discriminatedUnion("operation", [
        z.object({
          operation: z.literal("create"),
          title: z.string().trim().min(3).max(120),
          businessName: z.string().trim().min(2).max(120),
          contact: z.string().trim().min(3).max(200),
          category: z.enum(liveCategories),
          city: z.string().trim().min(2).max(100),
          description: z.string().trim().min(20).max(2000),
          price: z.number().int().min(1).max(10000000),
          stock: z.number().int().min(1).max(10000),
          capacity: z.number().int().min(1).max(10000),
        }),
        z.object({ operation: z.enum(["publish", "archive"]), id: z.uuid() }),
      ])
      .parse(body);
    if (command.operation === "create") {
      const { operation: _, ...values } = command;
      await db
        .insert(weddingShops)
        .values({
          ownerId: userId,
          name: values.businessName,
          contact: values.contact,
          city: values.city,
        })
        .onConflictDoNothing();
      const [shop] = await db
        .select()
        .from(weddingShops)
        .where(
          and(
            eq(weddingShops.ownerId, userId),
            eq(weddingShops.name, values.businessName),
          ),
        );
      if (!shop) throw new MarketplaceError(409, "Please try again.");
      const [listing] = await db
        .insert(rentalListings)
        .values({ ...values, ownerId: userId, shopId: shop.id })
        .returning();
      return reply({ listing }, 201);
    }
    const [listing] = await db
      .update(rentalListings)
      .set({ published: command.operation === "publish" })
      .where(
        and(
          eq(rentalListings.id, command.id),
          eq(rentalListings.ownerId, userId),
        ),
      )
      .returning();
    if (!listing)
      throw new MarketplaceError(
        404,
        "Rental not found in your supplier account.",
      );
    return reply({ listing });
  }
  if (action === "reservation") {
    const { booking, created } = await reserve(userId, body, db);
    return reply({ booking }, created ? 201 : 200);
  }
  if (action === "checkout") return checkout(userId, body, db);
  if (action === "booking-decision") {
    const input = z
      .object({
        id: z.uuid(),
        decision: z.enum(["confirmed", "declined", "cancelled"]),
      })
      .parse(body);
    const booking = await db.transaction(async (tx) => {
      // Every transition for one rental locks its inventory row first, serializing stock checks.
      const [lookup] = await tx
        .select({ listingId: rentalBookings.listingId })
        .from(rentalBookings)
        .where(eq(rentalBookings.id, input.id));
      if (!lookup) throw new MarketplaceError(404, "Request not found.");
      const [listing] = await tx
        .select()
        .from(rentalListings)
        .where(eq(rentalListings.id, lookup.listingId))
        .for("update");
      const [current] = await tx
        .select()
        .from(rentalBookings)
        .where(eq(rentalBookings.id, input.id))
        .for("update");
      if (!listing || !current)
        throw new MarketplaceError(404, "Request not found.");
      const actor = input.decision === "cancelled" ? "renter" : "supplier";
      if ((actor === "renter" ? current.renterId : listing.ownerId) !== userId)
        throw new MarketplaceError(404, "Request not found in your account.");
      if (current.status === input.decision) return current;
      if (
        !canTransition(current.status as BookingStatus, input.decision, actor)
      )
        throw new MarketplaceError(
          409,
          "This request is no longer pending. Confirmed reservations need an agreed cancellation with the supplier.",
        );
      if (input.decision === "confirmed") {
        if (current.day < new Date().toISOString().slice(0, 10))
          throw new MarketplaceError(409, "Past dates cannot be confirmed.");
        const [count] = await tx
          .select({
            units: sql<number>`coalesce(sum(${rentalBookings.quantity}),0)::integer`,
          })
          .from(rentalBookings)
          .where(
            and(
              eq(rentalBookings.listingId, listing.id),
              eq(rentalBookings.day, current.day),
              eq(rentalBookings.status, "confirmed"),
            ),
          );
        if (availableUnits(listing.stock, count?.units ?? 0) < current.quantity)
          throw new MarketplaceError(
            409,
            "There is no longer enough stock on this date.",
          );
      }
      const [saved] = await tx
        .update(rentalBookings)
        .set({ status: input.decision })
        .where(eq(rentalBookings.id, current.id))
        .returning();
      return saved;
    });
    return reply({ booking });
  }
  throw new MarketplaceError(404, "Marketplace action not found.");
}
