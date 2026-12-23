import "server-only";

import { cache } from "react";
import { notFound } from "next/navigation";

import type {
  LiveRental,
  Shop,
  ShopSummary,
} from "@acme/api/weddings/marketplace";

export interface Catalog {
  marketplace: { listings: LiveRental[] };
  product: { listing: LiveRental; shop: Shop };
  shops: { shops: ShopSummary[] };
  shop: { shop: Shop; listings: LiveRental[] };
}
type Result<T> = { data: T; error?: undefined } | { data?: T; error: string };

/** Reads public catalogue data while a page renders. */
async function read<K extends keyof Catalog>(
  action: K,
  query: Record<string, string | undefined>,
): Promise<{
  status: number;
  body: Catalog[K] & { error?: string; details?: string[] };
}> {
  // eslint-disable-next-line no-restricted-properties
  const base = process.env.WEDDINGS_GATEWAY_URL ?? "http://localhost:3001";
  const url = new URL(`/api/weddings/${action}`, base);
  for (const [name, value] of Object.entries(query))
    if (value) url.searchParams.set(name, value);
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (response.status >= 500)
    throw new Error("The booking service is offline.");
  return {
    status: response.status,
    body: (await response.json()) as Catalog[K] & {
      error?: string;
      details?: string[];
    },
  };
}
/** Lists report bad filters, such as a past date, next to the form. */
export async function readList<K extends "marketplace" | "shops">(
  action: K,
  query: Record<string, string | undefined>,
): Promise<Result<Catalog[K]>> {
  const { status, body } = await read(action, query);
  return status === 200
    ? { data: body }
    : { error: body.details?.[0] ?? body.error ?? "Please check your search." };
}
/** An unknown or malformed id is simply a page that does not exist. */
export const readProduct = cache(async (id: string) => {
  const { status, body } = await read("product", { id });
  if (status !== 200) notFound();
  return body;
});
export const readShop = cache(async (id: string) => {
  const { status, body } = await read("shop", { id });
  if (status !== 200) notFound();
  return body;
});

export type SearchParams = Promise<
  Record<string, string | string[] | undefined>
>;
export async function readQuery(searchParams: SearchParams) {
  const values = await searchParams;
  return (name: string) => {
    const value = values[name];
    return (Array.isArray(value) ? value[0] : value) ?? "";
  };
}
