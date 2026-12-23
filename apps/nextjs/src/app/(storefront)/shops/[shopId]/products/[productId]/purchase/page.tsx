import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { money } from "@acme/api/weddings/domain";
import { categoryKind, priceUnit } from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import type { SearchParams } from "../../../../../_lib/gateway";
import * as ui from "~/app/_components/ui";
import AddToCartForm from "../../../../../_components/add-to-cart-form";
import PhotoGallery from "../../../../../_components/photo-gallery";
import { readProduct, readQuery } from "../../../../../_lib/gateway";
import { detailsPath } from "../../../../../_lib/sections";

export const metadata: Metadata = { title: "Add to cart — Wedtopia" };
export default async function PurchaseProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ shopId: string; productId: string }>;
  searchParams: SearchParams;
}) {
  const { shopId, productId } = await params;
  const { listing, shop } = await readProduct(productId);
  if (shop.id !== shopId) notFound();
  if (categoryKind(listing.category) !== "shop")
    redirect(`${detailsPath(listing)}/book`);
  const query = await readQuery(searchParams);
  return (
    <>
      <Link className={ui.textLink} href={`/shops/${shop.id}`}>
        ← {shop.name}
      </Link>
      <h1 className={ui.pageTitle}>{listing.title}</h1>
      <PhotoGallery photos={listing.photos} title={listing.title} />
      <p className={cn(ui.bodyText, "not-first:mt-5")}>{listing.description}</p>
      <p className={ui.bodyText}>
        {money(listing.price)} {priceUnit(listing.category)}
      </p>
      <AddToCartForm
        listing={listing}
        ceremonyDate={query("ceremonyDate")}
        guestCount={query("guests")}
      />
    </>
  );
}
