import { z } from "zod/v4";

import type { db as defaultDatabase } from "@acme/db/client";
import { eq } from "@acme/db";
import { weddingShops } from "@acme/db/wedding-marketplace";

export type Database = typeof defaultDatabase;
/** The database itself or an open transaction. */
export type Executor = Pick<Database, "select" | "insert" | "transaction">;

export class MarketplaceError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export interface MarketplaceResult {
  data: unknown;
  status: number;
}
export const reply = (data: unknown, status = 200): MarketplaceResult => ({
  data,
  status,
});
export const today = () => new Date().toISOString().slice(0, 10);
export const daySchema = z.iso
  .date()
  .refine((day) => day >= today(), "Choose today or a future date");
/** Shops and couples use separate accounts: owning a shop makes a shop account. */
export async function rejectShopAccount(userId: string, db: Executor) {
  const [shop] = await db
    .select({ id: weddingShops.id })
    .from(weddingShops)
    .where(eq(weddingShops.ownerId, userId))
    .limit(1);
  if (shop)
    throw new MarketplaceError(
      403,
      "Shop accounts cannot place orders. Sign in with your couple account.",
    );
}
