import { z } from "zod/v4";

/** What a business mainly offers. It sets the wording; any business can list anything. */
export const businessKinds = ["place", "performer", "shop"] as const;
export type BusinessKind = (typeof businessKinds)[number];
export const kindCategories = {
  place: ["Venues"],
  performer: ["Bands", "DJs", "Musicians", "Dancers"],
  shop: [
    "Flowers",
    "Catering",
    "Pastry",
    "Dresses",
    "Suits & costumes",
    "Vehicles",
    "Equipment",
    "Installations",
  ],
} as const;
export const liveCategories = [
  ...kindCategories.place,
  ...kindCategories.performer,
  ...kindCategories.shop,
] as const;
/** A text field whose errors people can read. Spaces around the text do not count. */
export const textField = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, `${label} needs at least ${min} characters.`)
    .max(max, `${label} can have at most ${max} characters.`);
/** The public details of a business. The form checks them before it creates an account. */
export const businessProfile = z.object({
  name: textField("The business name", 2, 120),
  city: textField("City", 2, 100),
  contact: textField("Public contact", 3, 200),
  description: textField("About", 20, 2000),
});
/** Which part of the site a listing belongs to. */
export const categoryKind = (category: string): BusinessKind =>
  businessKinds.find((kind) =>
    kindCategories[kind].some((c) => c === category),
  ) ?? "shop";
/**
 * - rental: a place or item borrowed for one day
 * - order: goods made for the day and delivered (bouquets, flowers)
 * - deal: a service priced by agreement (cooking and pastry firms)
 * - performance: a band or other act that comes to the event for a set price
 */
export type ServiceKind = "rental" | "order" | "deal" | "performance";
export function serviceKind(category: string): ServiceKind {
  if (category === "Flowers") return "order";
  if (categoryKind(category) === "performer") return "performance";
  return category === "Catering" || category === "Pastry" ? "deal" : "rental";
}
/** Whether the supplier comes to the couple and must know where and when. */
export const needsAddress = (category: string) =>
  ["order", "performance"].includes(serviceKind(category));
export function priceUnit(category: string) {
  if (category === "Venues") return "per day";
  return {
    rental: "per unit per day",
    order: "per item",
    deal: "per guest, guide price",
    performance: "per event",
  }[serviceKind(category)];
}
/** What `available` / `stock` counts for a listing. */
export function stockUnit(category: string) {
  return {
    rental: "units",
    order: "items that day",
    deal: "events that day",
    performance: "events that day",
  }[serviceKind(category)];
}
/** Only places and catered services depend on how many guests come. */
export function hostsGuests(category: string) {
  return category === "Venues" || serviceKind(category) === "deal";
}
/** Suppliers always see a name; the email is shared once both sides agree. */
export interface Customer {
  name: string;
  email: string | null;
}
export type BookingStatus = "pending" | "confirmed" | "declined" | "cancelled";
export interface LiveRental {
  id: string;
  ownerId?: string;
  shopId: string;
  title: string;
  businessName: string;
  contact: string;
  category: string;
  city: string;
  description: string;
  price: number;
  stock: number;
  capacity: number;
  published: boolean;
  createdAt: string;
  available?: number;
  /** Photo ids, cover first. */
  photos: string[];
}
export const maxPhotos = 8;
/** The browser shrinks photos below this before sending them. */
export const maxPhotoBytes = 1000000;
export const photoUrl = (id: string) => `/api/weddings/photo?id=${id}`;
export interface Shop {
  id: string;
  kind: BusinessKind;
  name: string;
  contact: string;
  city: string;
  description: string;
  createdAt: string;
}
export interface ShopSummary extends Shop {
  categories: string[];
  products: number;
  /** The cover of the newest product that has photos. */
  photo: string | null;
}
export interface LiveBooking {
  id: string;
  listingId: string;
  renterId?: string;
  day: string;
  quantity: number;
  unitPrice: number;
  title: string;
  businessName: string;
  contact: string;
  total: number;
  status: BookingStatus;
  note: string;
  deliveryAddress: string | null;
  deliveryTime: string | null;
  customer?: Customer;
  createdAt: string;
}
export const bookingLabels: Record<BookingStatus, string> = {
  pending: "Awaiting supplier",
  confirmed: "Confirmed by supplier",
  declined: "Declined",
  cancelled: "Cancelled",
};
export function canTransition(
  status: BookingStatus,
  next: BookingStatus,
  actor: "renter" | "supplier",
) {
  return (
    status === "pending" &&
    (actor === "renter"
      ? next === "cancelled"
      : next === "confirmed" || next === "declined")
  );
}
export function availableUnits(stock: number, confirmed: number) {
  if (![stock, confirmed].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw new Error("Invalid inventory count");
  return Math.max(0, stock - confirmed);
}
export function bookingTotal(price: number, quantity: number) {
  if (
    !Number.isSafeInteger(price) ||
    price < 1 ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    !Number.isSafeInteger(price * quantity) ||
    price * quantity > 2000000000
  )
    throw new Error("Invalid rental amount");
  return price * quantity;
}

export type DealStatus =
  | "requested"
  | "offered"
  | "countered"
  | "accepted"
  | "declined"
  | "cancelled";
export type DealActor = "couple" | "supplier";
export const dealActions = [
  "offer",
  "counter",
  "accept",
  "decline",
  "cancel",
] as const;
export type DealAction = (typeof dealActions)[number];
export interface DealEvent {
  id: string;
  revision: number;
  actor: DealActor;
  action: "request" | DealAction;
  amount: number | null;
  message: string;
  createdAt: string;
}
export interface LiveDeal {
  id: string;
  listingId: string;
  day: string;
  guests: number;
  brief: string;
  title: string;
  businessName: string;
  contact: string;
  amount: number | null;
  status: DealStatus;
  revision: number;
  createdAt: string;
  events: DealEvent[];
  customer?: Customer;
}
export const dealLabels: Record<DealStatus, string> = {
  requested: "Awaiting supplier's offer",
  offered: "Offer from supplier",
  countered: "Counter-offer from couple",
  accepted: "Deal agreed",
  declined: "Declined by supplier",
  cancelled: "Cancelled by couple",
};
const dealMoves: Record<
  DealStatus,
  Record<DealActor, readonly DealAction[]>
> = {
  requested: { couple: ["cancel"], supplier: ["offer", "decline"] },
  // A supplier may improve or withdraw an offer that is still open.
  offered: {
    couple: ["accept", "counter", "cancel"],
    supplier: ["offer", "decline"],
  },
  countered: {
    couple: ["cancel"],
    supplier: ["accept", "offer", "decline"],
  },
  accepted: { couple: [], supplier: [] },
  declined: { couple: [], supplier: [] },
  cancelled: { couple: [], supplier: [] },
};
/** Moves open to one side. Nobody can accept their own price. */
export function allowedDealActions(status: DealStatus, actor: DealActor) {
  return dealMoves[status][actor];
}
export function dealStatusAfter(action: DealAction): DealStatus {
  return (
    {
      offer: "offered",
      counter: "countered",
      accept: "accepted",
      decline: "declined",
      cancel: "cancelled",
    } as const
  )[action];
}
/** What a shop owner's dashboard loads. */
export interface ShopDashboard {
  shops: Shop[];
  listings: LiveRental[];
  bookings: LiveBooking[];
  deals: LiveDeal[];
  /** Confirmed bookings and agreed deals of all time, in TRY. */
  confirmedTotal: number;
}
/** What the wedding assistant looks for in the supplier directory. */
export interface SupplierSearch {
  categories: (typeof liveCategories)[number][];
  city: string;
  day: string;
  guests: number;
  budget: number;
  words: string[];
}
export type SupplierMatch = Pick<
  LiveRental,
  | "id"
  | "shopId"
  | "title"
  | "businessName"
  | "category"
  | "city"
  | "description"
  | "price"
> & {
  /** For the whole event: caterers and pastry firms are priced per guest. */
  estimate: number;
  photo: string | null;
};
/** The assistant's answer: one choice per category, with the runners-up. */
export interface SupplierAdvice {
  text: string;
  search: SupplierSearch;
  suggestions: {
    category: string;
    best: SupplierMatch;
    reason: string;
    others: SupplierMatch[];
  }[];
  /** Categories without a match. */
  missing: string[];
}
/** Requests where the shop has to answer next. */
export function awaitingShop({
  bookings,
  deals,
}: Pick<ShopDashboard, "bookings" | "deals">) {
  return {
    bookings: bookings.filter((b) => b.status === "pending"),
    deals: deals.filter(
      (d) => d.status === "requested" || d.status === "countered",
    ),
  };
}
/** Only what suppliers have agreed to; pending requests are not commitments. */
export function committedTotal(
  bookings: Pick<LiveBooking, "status" | "total">[],
  deals: Pick<LiveDeal, "status" | "amount">[],
) {
  return (
    bookings
      .filter((b) => b.status === "confirmed")
      .reduce((sum, b) => sum + b.total, 0) +
    deals
      .filter((d) => d.status === "accepted")
      .reduce((sum, d) => sum + (d.amount ?? 0), 0)
  );
}

/** One line of the cart. Titles and prices are for display; checkout re-reads them. */
export interface CartItem {
  /** Also the idempotency key, so retrying a checkout never orders twice. */
  key: string;
  listingId: string;
  shopId: string;
  title: string;
  businessName: string;
  category: string;
  price: number;
  day: string;
  quantity: number;
  guests: number;
  note: string;
  deliveryAddress: string;
  deliveryTime: string;
}
const isUuid = (value: unknown) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
/** Drops anything malformed from a cart restored from device storage. */
export function readCart(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  return (value as (Partial<CartItem> | null)[])
    .filter(
      (item): item is CartItem =>
        !!item &&
        typeof item === "object" &&
        [item.key, item.listingId, item.shopId].every(isUuid) &&
        [
          item.title,
          item.businessName,
          item.day,
          item.note,
          item.deliveryAddress,
          item.deliveryTime,
        ].every((text) => typeof text === "string") &&
        liveCategories.some((c) => c === item.category) &&
        [item.price, item.quantity, item.guests].every(
          (n) => Number.isSafeInteger(n) && (n ?? 0) > 0,
        ),
    )
    .slice(0, maxCartItems);
}
export const maxCartItems = 20;
/** Availability in words, such as "Available" or "3 items available". */
export function availabilityText(category: string, available: number) {
  if (!available) return "Fully booked on this date";
  if (hostsGuests(category) || serviceKind(category) === "performance")
    return "Available on this date";
  const unit = serviceKind(category) === "order" ? "item" : "unit";
  return `${available} ${unit}${available === 1 ? "" : "s"} available on this date`;
}
/** Fixed prices only: negotiated services are priced later by the supplier. */
export function cartTotal(
  items: Pick<CartItem, "category" | "price" | "quantity">[],
) {
  return items
    .filter((item) => serviceKind(item.category) !== "deal")
    .reduce((sum, item) => sum + item.price * item.quantity, 0);
}
export function checkoutRequest(items: CartItem[]) {
  return {
    expectedTotal: cartTotal(items),
    items: items.map((item) => {
      const common = {
        listingId: item.listingId,
        day: item.day,
        idempotencyKey: item.key,
      };
      const kind = serviceKind(item.category);
      return kind === "deal"
        ? {
            type: "deal" as const,
            ...common,
            guests: item.guests,
            brief: item.note,
          }
        : {
            type: "booking" as const,
            ...common,
            quantity: item.quantity,
            note: item.note,
            ...(needsAddress(item.category)
              ? {
                  deliveryAddress: item.deliveryAddress,
                  deliveryTime: item.deliveryTime,
                }
              : {}),
          };
    }),
  };
}
