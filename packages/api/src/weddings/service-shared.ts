import { z } from "zod/v4";

import type { db as defaultDatabase } from "@acme/db/client";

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
