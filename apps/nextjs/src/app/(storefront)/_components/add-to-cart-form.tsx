"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type { LiveRental } from "@acme/api/weddings/marketplace";
import { money } from "@acme/api/weddings/domain";
import {
  availabilityText,
  needsAddress,
  serviceKind,
} from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";
import { addToCart } from "../_lib/cart-store";
import { useSavedPlan } from "../_lib/saved-plan";

const today = () => new Date().toISOString().slice(0, 10);

/** Collects what one place, product or service needs before it joins the cart. */
export default function AddToCartForm({
  listing,
  ceremonyDate,
  guestCount,
}: {
  listing: LiveRental;
  ceremonyDate: string;
  guestCount: string;
}) {
  const router = useRouter();
  const kind = serviceKind(listing.category);
  const isPlace = listing.category === "Venues";
  const performs = kind === "performance";
  const hasAddress = needsAddress(listing.category);
  // Until someone types, fill gaps from the wedding they are already planning.
  const plan = useSavedPlan();
  const [dayInput, setDay] = useState<string>();
  const [guestInput, setGuests] = useState<string>();
  const plannedDay = plan && plan.date >= today() ? plan.date : "";
  const day = dayInput ?? (ceremonyDate || plannedDay);
  const guests =
    guestInput ?? (guestCount || (plan ? String(plan.guests) : ""));
  const [quantity, setQuantity] = useState("1");
  const [note, setNote] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryTime, setDeliveryTime] = useState(
    performs ? "19:00" : "10:00",
  );
  const [availability, setAvailability] = useState<{
    day: string;
    units: number | null;
  }>();
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!day || day < today()) return;
    const controller = new AbortController();
    fetch(`/api/weddings/product?id=${listing.id}&day=${day}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const result = (await response.json()) as { listing: LiveRental };
        setAvailability({ day, units: result.listing.available ?? null });
      })
      .catch(() => {
        if (!controller.signal.aborted) setAvailability({ day, units: null });
      });
    return () => controller.abort();
  }, [day, listing.id]);

  const units = availability?.day === day ? availability.units : undefined;
  const needsGuests = isPlace || kind === "deal";
  const count = needsGuests || performs ? 1 : Number(quantity) || 0;
  return (
    <form
      className={ui.formCard}
      onSubmit={(event) => {
        event.preventDefault();
        try {
          addToCart({
            key: crypto.randomUUID(),
            listingId: listing.id,
            shopId: listing.shopId,
            title: listing.title,
            businessName: listing.businessName,
            category: listing.category,
            price: listing.price,
            day,
            quantity: count,
            guests: Number(guests) || 1,
            // Venues have no guest field of their own, so tell the host here.
            note: (isPlace
              ? `Ceremony for ${guests} guests. ${note}`
              : note
            ).trim(),
            deliveryAddress: hasAddress ? deliveryAddress.trim() : "",
            deliveryTime: hasAddress ? deliveryTime : "",
          });
          router.push("/cart");
        } catch (error) {
          setStatus((error as Error).message);
        }
      }}
    >
      <div className={ui.fields}>
        <label className={ui.field}>
          {isPlace ? "Ceremony date" : "Wedding date"}
          <input
            className={ui.input}
            type="date"
            required
            min={today()}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </label>
        {needsGuests ? (
          <label className={ui.field}>
            Guests, up to {listing.capacity}
            <input
              className={ui.input}
              type="number"
              required
              min={1}
              max={listing.capacity}
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
            />
          </label>
        ) : performs ? null : (
          <label className={ui.field}>
            Quantity
            <input
              className={ui.input}
              type="number"
              required
              min={1}
              max={units ?? listing.stock}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </label>
        )}
        {hasAddress && (
          <>
            <label className={ui.field}>
              {performs ? "Where to perform" : "Delivery address"}
              <input
                className={ui.input}
                required
                minLength={5}
                maxLength={300}
                autoComplete="street-address"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
              />
            </label>
            <label className={ui.field}>
              {performs ? "Start time" : "Deliver by"}
              <input
                className={ui.input}
                type="time"
                required
                value={deliveryTime}
                onChange={(e) => setDeliveryTime(e.target.value)}
              />
            </label>
          </>
        )}
        <label className={cn(ui.field, "col-span-full")}>
          {kind === "deal" ? "What would you like?" : "Note for the supplier"}
          <textarea
            className={ui.textarea}
            required={kind === "deal"}
            minLength={kind === "deal" ? 10 : undefined}
            maxLength={900}
            placeholder={
              kind === "deal"
                ? "Menu or cake ideas, dietary needs, serving time…"
                : performs
                  ? "Optional: first dance, favourite songs, stage or garden"
                  : "Optional"
            }
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      </div>
      <p className="my-4" aria-live="polite">
        {!day
          ? "Choose a date to check availability."
          : units === undefined
            ? "Checking availability…"
            : units === null
              ? "Availability could not be checked. It is checked again at checkout."
              : `${availabilityText(listing.category, units)}.`}
      </p>
      <p className="my-4">
        {kind === "deal" ? (
          <>
            Guide price{" "}
            <strong>{money(listing.price * (Number(guests) || 0))}</strong>. The
            supplier replies with an offer you can accept or negotiate.
          </>
        ) : (
          <>
            Total <strong>{money(listing.price * count)}</strong>
          </>
        )}
      </p>
      <button className={ui.darkButton} disabled={units === 0}>
        Add to cart
      </button>
      {status && (
        <p className="text-alert" role="alert">
          {status}
        </p>
      )}
    </form>
  );
}
