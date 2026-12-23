import { categoryKind } from "@acme/api/weddings/marketplace";

/** Places and performers are booked from their own pages, everything else from its shop. */
export const sections = {
  place: {
    path: "/places",
    all: "All places",
    date: "Ceremony date",
    book: "Book this place",
    owner: "Host",
  },
  performer: {
    path: "/bands",
    all: "All bands and performers",
    date: "Wedding date",
    book: "Book this act",
    owner: "Booked through",
  },
  shop: { path: "/shops", all: "All shops" },
} as const;
export type BookableKind = "place" | "performer";

/** The page about one listing; products are described by their shop. */
export function detailsPath(listing: {
  id: string;
  shopId: string;
  category: string;
}) {
  const kind = categoryKind(listing.category);
  return kind === "shop"
    ? `/shops/${listing.shopId}`
    : `${sections[kind].path}/${listing.id}`;
}
/** The page where one offer can be read and booked or added to the cart. */
export const offerPath = (listing: Parameters<typeof detailsPath>[0]) =>
  categoryKind(listing.category) === "shop"
    ? `${detailsPath(listing)}/products/${listing.id}/purchase`
    : detailsPath(listing);
