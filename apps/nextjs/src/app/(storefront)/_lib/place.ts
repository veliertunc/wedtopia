import "server-only";

import { notFound } from "next/navigation";

import { readProduct } from "./gateway";

/** Only venues are places; any other product belongs to its shop's pages. */
export async function readPlace(id: string) {
  const product = await readProduct(id);
  if (product.listing.category !== "Venues") notFound();
  return product;
}
