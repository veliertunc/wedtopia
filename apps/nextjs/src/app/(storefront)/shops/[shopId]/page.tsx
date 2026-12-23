import type { Metadata } from "next";
import Link from "next/link";

import type { BusinessKind } from "@acme/api/weddings/marketplace";
import { categoryKind, serviceKind } from "@acme/api/weddings/marketplace";

import * as ui from "~/app/_components/ui";
import ListingCard from "../../_components/listing-card";
import { readShop } from "../../_lib/gateway";
import { detailsPath, sections } from "../../_lib/sections";

const allGroups = [
  { kind: "shop", title: "Products and services" },
  { kind: "place", title: "Places" },
  { kind: "performer", title: "Music and performances" },
] as const;

interface Props {
  params: Promise<{ shopId: string }>;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shop } = await readShop((await params).shopId);
  return {
    title: `${shop.name} — Wedtopia`,
    description: shop.description.slice(0, 160) || undefined,
  };
}
export default async function ShopPage({ params }: Props) {
  const { shop, listings } = await readShop((await params).shopId);
  const of = (kind: BusinessKind) =>
    listings.filter((l) => categoryKind(l.category) === kind);
  // What the business mainly offers comes first.
  const groups = [...allGroups].sort(
    (a, b) => Number(b.kind === shop.kind) - Number(a.kind === shop.kind),
  );
  const section = sections[shop.kind];
  return (
    <>
      <Link className={ui.textLink} href={section.path}>
        ← {section.all}
      </Link>
      <h1 className={ui.pageTitle}>{shop.name}</h1>
      {shop.description && <p className={ui.bodyText}>{shop.description}</p>}
      <p className={ui.bodyText}>
        {shop.city} · {shop.contact}
      </p>
      {groups.map(
        ({ kind, title }) =>
          of(kind).length > 0 && (
            <section key={kind}>
              <h2 className={ui.sectionTitle}>{title}</h2>
              <div className={ui.grid}>
                {of(kind).map((listing) => (
                  <ListingCard
                    key={listing.id}
                    listing={listing}
                    href={
                      kind === "shop"
                        ? `/shops/${shop.id}/products/${listing.id}/purchase`
                        : detailsPath(listing)
                    }
                    action={
                      kind === "place"
                        ? "View place"
                        : kind === "performer"
                          ? "View act"
                          : serviceKind(listing.category) === "deal"
                            ? "Ask for an offer"
                            : "Choose"
                    }
                  />
                ))}
              </div>
            </section>
          ),
      )}
    </>
  );
}
