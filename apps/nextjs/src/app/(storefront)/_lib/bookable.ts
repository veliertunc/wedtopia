import "server-only";

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { categoryKind } from "@acme/api/weddings/marketplace";

import type { SearchParams } from "./gateway";
import type { BookableKind } from "./sections";
import { readProduct } from "./gateway";

export interface BookableProps {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}
/** A place is not found under /bands, nor a band under /places. */
export async function readBookable(
  { params }: Pick<BookableProps, "params">,
  kind: BookableKind,
) {
  const product = await readProduct((await params).id);
  if (categoryKind(product.listing.category) !== kind) notFound();
  return product;
}
export async function bookableMetadata(
  props: Pick<BookableProps, "params">,
  kind: BookableKind,
): Promise<Metadata> {
  const { listing } = await readBookable(props, kind);
  return {
    title: `${listing.title} — Wedtopia`,
    description: listing.description.slice(0, 160),
  };
}
