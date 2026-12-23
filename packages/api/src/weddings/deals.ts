import { z } from "zod/v4";

import { and, asc, desc, eq, inArray, sql } from "@acme/db";
import { user } from "@acme/db/schema";
import {
  rentalListings,
  weddingDealEvents,
  weddingDeals,
} from "@acme/db/wedding-marketplace";

import type { DealActor, DealStatus } from "./marketplace";
import type { Database, Executor, MarketplaceResult } from "./service-shared";
import { confirmedCounts } from "./catalog";
import {
  allowedDealActions,
  availableUnits,
  dealActions,
  dealStatusAfter,
  serviceKind,
} from "./marketplace";
import {
  daySchema,
  MarketplaceError,
  rejectShopAccount,
  reply,
  today,
} from "./service-shared";

type Deal = typeof weddingDeals.$inferSelect;

async function withEvents<T extends Deal>(deals: T[], db: Database) {
  if (!deals.length) return [];
  const events = await db
    .select()
    .from(weddingDealEvents)
    .where(
      inArray(
        weddingDealEvents.dealId,
        deals.map((d) => d.id),
      ),
    )
    .orderBy(asc(weddingDealEvents.revision));
  return deals.map((deal) => ({
    ...deal,
    events: events.filter((e) => e.dealId === deal.id),
  }));
}

export async function supplierDeals(ownerId: string, db: Database) {
  const rows = await db
    .select({ deal: weddingDeals, name: user.name, email: user.email })
    .from(weddingDeals)
    .innerJoin(rentalListings, eq(weddingDeals.listingId, rentalListings.id))
    .innerJoin(user, eq(weddingDeals.renterId, user.id))
    .where(eq(rentalListings.ownerId, ownerId))
    // Open negotiations first, then agreed events ahead, then history.
    .orderBy(
      desc(
        sql`${weddingDeals.status} in ('requested', 'offered', 'countered')`,
      ),
      desc(
        sql`${weddingDeals.status} = 'accepted' and ${weddingDeals.day} >= ${today()}`,
      ),
      desc(weddingDeals.createdAt),
    )
    .limit(200);
  return withEvents(
    rows.map(({ deal, name, email }) => ({
      ...deal,
      customer: { name, email: deal.status === "accepted" ? email : null },
    })),
    db,
  );
}

export const dealRequestSchema = z.object({
  listingId: z.uuid(),
  day: daySchema,
  guests: z.number().int().min(1).max(10000),
  brief: z.string().trim().min(10).max(2000),
  idempotencyKey: z.uuid(),
});
const decisionSchema = z
  .object({
    id: z.uuid(),
    action: z.enum(dealActions),
    /** The revision the person was looking at when they decided. */
    revision: z.number().int().min(1),
    amount: z.number().int().min(1).max(2000000000).optional(),
    message: z.string().trim().max(2000).default(""),
  })
  .refine(
    (d) =>
      (d.action === "offer" || d.action === "counter") ===
      (d.amount !== undefined),
    "Enter a total price for your offer",
  );

export async function requestDeal(userId: string, body: unknown, db: Executor) {
  const input = dealRequestSchema.parse(body);
  const find = async () => {
    const [deal] = await db
      .select()
      .from(weddingDeals)
      .where(
        and(
          eq(weddingDeals.renterId, userId),
          eq(weddingDeals.idempotencyKey, input.idempotencyKey),
        ),
      );
    if (
      deal &&
      (deal.listingId !== input.listingId ||
        deal.day !== input.day ||
        deal.guests !== input.guests ||
        deal.brief !== input.brief)
    )
      throw new MarketplaceError(
        409,
        "This request key was already used for different details.",
      );
    return deal;
  };
  const existing = await find();
  if (existing) return { deal: existing, created: false };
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
    throw new MarketplaceError(404, "This service is no longer published.");
  if (serviceKind(listing.category) !== "deal")
    throw new MarketplaceError(
      400,
      "This listing has a fixed price. Request it directly instead.",
    );
  if (listing.ownerId === userId)
    throw new MarketplaceError(400, "You cannot request your own service.");
  await rejectShopAccount(userId, db);
  if (input.guests > listing.capacity)
    throw new MarketplaceError(
      400,
      `This supplier serves up to ${listing.capacity} guests.`,
    );
  const agreed = await confirmedCounts([listing.id], input.day, db);
  if (!availableUnits(listing.stock, agreed.get(listing.id) ?? 0))
    throw new MarketplaceError(
      409,
      "The supplier is fully booked on this date.",
    );
  await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(weddingDeals)
      .values({
        ...input,
        renterId: userId,
        title: listing.title,
        businessName: listing.businessName,
        contact: listing.contact,
      })
      .onConflictDoNothing()
      .returning();
    // No row means a concurrent copy of this request already created the deal.
    if (created)
      await tx.insert(weddingDealEvents).values({
        dealId: created.id,
        revision: created.revision,
        actor: "couple",
        action: "request",
        message: input.brief,
      });
  });
  const deal = await find();
  if (!deal) throw new MarketplaceError(409, "Please try again.");
  return { deal, created: true };
}

async function decideDeal(userId: string, body: unknown, db: Database) {
  const input = decisionSchema.parse(body);
  const deal = await db.transaction(async (tx) => {
    const [lookup] = await tx
      .select({ listingId: weddingDeals.listingId })
      .from(weddingDeals)
      .where(eq(weddingDeals.id, input.id));
    if (!lookup) throw new MarketplaceError(404, "Deal not found.");
    // Listing first, then deal: the same lock order as reservations, which
    // serializes capacity checks between simultaneous acceptances.
    const [listing] = await tx
      .select()
      .from(rentalListings)
      .where(eq(rentalListings.id, lookup.listingId))
      .for("update");
    const [current] = await tx
      .select()
      .from(weddingDeals)
      .where(eq(weddingDeals.id, input.id))
      .for("update");
    if (!listing || !current)
      throw new MarketplaceError(404, "Deal not found.");
    const actor: DealActor | null =
      current.renterId === userId
        ? "couple"
        : listing.ownerId === userId
          ? "supplier"
          : null;
    if (!actor)
      throw new MarketplaceError(404, "Deal not found in your account.");
    if (current.revision !== input.revision)
      throw new MarketplaceError(
        409,
        "This deal has changed since you opened it. Refresh and review the latest terms.",
      );
    if (
      !allowedDealActions(current.status as DealStatus, actor).includes(
        input.action,
      )
    )
      throw new MarketplaceError(
        409,
        "That step is not available for this deal right now.",
      );
    if (["offer", "counter", "accept"].includes(input.action)) {
      if (current.day < today())
        throw new MarketplaceError(409, "This event date has passed.");
    }
    if (input.action === "accept") {
      const [count] = await tx
        .select({ events: sql<number>`count(*)::integer` })
        .from(weddingDeals)
        .where(
          and(
            eq(weddingDeals.listingId, listing.id),
            eq(weddingDeals.day, current.day),
            eq(weddingDeals.status, "accepted"),
          ),
        );
      if (!availableUnits(listing.stock, count?.events ?? 0))
        throw new MarketplaceError(
          409,
          "The supplier is fully booked on this date.",
        );
    }
    const amount = input.amount ?? current.amount;
    const revision = current.revision + 1;
    const [saved] = await tx
      .update(weddingDeals)
      .set({ status: dealStatusAfter(input.action), amount, revision })
      .where(eq(weddingDeals.id, current.id))
      .returning();
    await tx.insert(weddingDealEvents).values({
      dealId: current.id,
      revision,
      actor,
      action: input.action,
      amount,
      message: input.message,
    });
    return saved;
  });
  return reply({ deal });
}

export async function dealMarketplace(
  action: string,
  userId: string,
  body: unknown,
  db: Database,
): Promise<MarketplaceResult> {
  if (action === "deal-request") {
    const { deal, created } = await requestDeal(userId, body, db);
    return reply({ deal }, created ? 201 : 200);
  }
  if (action === "deal-decision") return decideDeal(userId, body, db);
  const deals = await db
    .select()
    .from(weddingDeals)
    .where(eq(weddingDeals.renterId, userId))
    .orderBy(desc(weddingDeals.createdAt))
    .limit(100);
  return reply({ deals: await withEvents(deals, db) });
}
