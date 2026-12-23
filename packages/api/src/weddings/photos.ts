import { z } from "zod/v4";

import { and, asc, eq, inArray, notInArray } from "@acme/db";
import { rentalListings, weddingPhotos } from "@acme/db/wedding-marketplace";

import type { Database, Executor, MarketplaceResult } from "./service-shared";
import { maxPhotoBytes, maxPhotos } from "./marketplace";
import { MarketplaceError, reply } from "./service-shared";

/** Reads the format from the file itself; what the sender claims is not used. */
function imageType(data: Buffer) {
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])))
    return "image/jpeg";
  if (data.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")))
    return "image/png";
  if (
    data.toString("latin1", 0, 4) === "RIFF" &&
    data.toString("latin1", 8, 12) === "WEBP"
  )
    return "image/webp";
  return null;
}

/** Adds each listing's photo ids, cover first, without loading the images. */
export async function withPhotos<T extends { id: string }>(
  listings: T[],
  db: Executor,
) {
  const photos = listings.length
    ? await db
        .select({ id: weddingPhotos.id, listingId: weddingPhotos.listingId })
        .from(weddingPhotos)
        .where(
          inArray(
            weddingPhotos.listingId,
            listings.map((l) => l.id),
          ),
        )
        .orderBy(asc(weddingPhotos.position), asc(weddingPhotos.createdAt))
    : [];
  const byListing = new Map<string, string[]>();
  for (const { id, listingId } of photos)
    byListing.set(listingId, [...(byListing.get(listingId) ?? []), id]);
  return listings.map((listing) => ({
    ...listing,
    photos: byListing.get(listing.id) ?? [],
  }));
}

/** Anyone who has a photo's random id can see it, like any image on a public page. */
export async function readPhoto(id: string | null, db: Executor) {
  const [photo] = await db
    .select({ type: weddingPhotos.type, data: weddingPhotos.data })
    .from(weddingPhotos)
    .where(eq(weddingPhotos.id, z.uuid().parse(id)));
  if (!photo) throw new MarketplaceError(404, "Photo not found.");
  return photo;
}

/** Locks the product, so parallel uploads cannot pass the limit or share a place. */
async function ownListing(
  id: string,
  userId: string,
  tx: Pick<Database, "select">,
) {
  const [listing] = await tx
    .select({ id: rentalListings.id })
    .from(rentalListings)
    .where(and(eq(rentalListings.id, id), eq(rentalListings.ownerId, userId)))
    .for("update");
  if (!listing)
    throw new MarketplaceError(404, "Product not found in your shop.");
}
const photosOf = (listingId: string, tx: Pick<Database, "select">) =>
  tx
    .select({ id: weddingPhotos.id, position: weddingPhotos.position })
    .from(weddingPhotos)
    .where(eq(weddingPhotos.listingId, listingId))
    .orderBy(asc(weddingPhotos.position), asc(weddingPhotos.createdAt));

export async function addPhoto(
  userId: string,
  body: unknown,
  db: Database,
): Promise<MarketplaceResult> {
  const input = z
    .union([
      z.object({
        listingId: z.uuid(),
        data: z.base64().max(Math.ceil(maxPhotoBytes / 3) * 4),
      }),
      // Duplicated products reuse a photo the shop already uploaded.
      z.object({ listingId: z.uuid(), copyOf: z.uuid() }),
    ])
    .parse(body);
  return db.transaction(async (tx) => {
    await ownListing(input.listingId, userId, tx);
    let image: { type: string; data: Buffer };
    if ("copyOf" in input) {
      const [source] = await tx
        .select({ type: weddingPhotos.type, data: weddingPhotos.data })
        .from(weddingPhotos)
        .innerJoin(
          rentalListings,
          eq(weddingPhotos.listingId, rentalListings.id),
        )
        .where(
          and(
            eq(weddingPhotos.id, input.copyOf),
            eq(rentalListings.ownerId, userId),
          ),
        );
      if (!source) throw new MarketplaceError(404, "Photo not found.");
      image = source;
    } else {
      const data = Buffer.from(input.data, "base64");
      const type = imageType(data);
      if (!type)
        throw new MarketplaceError(400, "Use a JPEG, PNG or WebP photo.");
      image = { type, data };
    }
    const existing = await photosOf(input.listingId, tx);
    if (existing.length >= maxPhotos)
      throw new MarketplaceError(
        409,
        `A product can have up to ${maxPhotos} photos.`,
      );
    const [photo] = await tx
      .insert(weddingPhotos)
      .values({
        ...image,
        listingId: input.listingId,
        position: (existing.at(-1)?.position ?? -1) + 1,
      })
      .returning({ id: weddingPhotos.id });
    return reply({ photo }, 201);
  });
}

/** Saves the order of a product's photos and deletes those left out. */
export async function arrangePhotos(
  userId: string,
  body: unknown,
  db: Database,
): Promise<MarketplaceResult> {
  const { listingId, photos } = z
    .object({
      listingId: z.uuid(),
      photos: z
        .array(z.uuid())
        .max(maxPhotos)
        .refine((ids) => new Set(ids).size === ids.length),
    })
    .parse(body);
  return db.transaction(async (tx) => {
    await ownListing(listingId, userId, tx);
    const existing = await photosOf(listingId, tx);
    if (photos.some((id) => !existing.some((photo) => photo.id === id)))
      throw new MarketplaceError(404, "Photo not found on this product.");
    await tx
      .delete(weddingPhotos)
      .where(
        and(
          eq(weddingPhotos.listingId, listingId),
          photos.length ? notInArray(weddingPhotos.id, photos) : undefined,
        ),
      );
    for (const [position, id] of photos.entries())
      await tx
        .update(weddingPhotos)
        .set({ position })
        .where(eq(weddingPhotos.id, id));
    return reply({ photos });
  });
}
