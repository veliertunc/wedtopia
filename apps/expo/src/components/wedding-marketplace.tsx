import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import type {
  LiveBooking,
  LiveDeal,
  LiveRental,
} from "@acme/api/weddings/marketplace";
import { initialPlan, money } from "@acme/api/weddings/domain";
import {
  bookingLabels,
  needsAddress,
  priceUnit,
  serviceKind,
  stockUnit,
} from "@acme/api/weddings/marketplace";

import type { DealDecision } from "./wedding-deals";
import WeddingDeal from "./wedding-deals";

export default function WeddingMarketplace({
  api,
}: {
  api: <T>(path: string, body?: unknown) => Promise<T>;
}) {
  const [day, setDay] = useState(initialPlan.date);
  const [city, setCity] = useState("");
  const [listings, setListings] = useState<LiveRental[]>([]);
  const [bookings, setBookings] = useState<LiveBooking[]>([]);
  const [selected, setSelected] = useState<LiveRental | null>(null);
  const [deals, setDeals] = useState<LiveDeal[]>([]);
  const [guests, setGuests] = useState(String(initialPlan.guests));
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryTime, setDeliveryTime] = useState("10:00");
  const [quantity, setQuantity] = useState("1");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [service, setService] = useState<{
    ready: boolean;
    message: string;
  } | null>(null);
  const key = useRef("");
  async function checkService() {
    try {
      setService(await api<{ ready: boolean; message: string }>("readiness"));
    } catch (error) {
      setService({ ready: false, message: (error as Error).message });
    }
  }
  useEffect(() => {
    void checkService();
  }, []);
  async function search() {
    if (busy) return;
    setBusy(true);
    setStatus("");
    setSelected(null);
    try {
      const result = await api<{ listings: LiveRental[] }>(
        `marketplace?${new URLSearchParams({ day, city: city.trim() })}`,
      );
      setListings(result.listings);
      setLoaded(true);
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function reload() {
    const [requests, negotiations] = await Promise.all([
      api<{ bookings: LiveBooking[] }>("bookings"),
      api<{ deals: LiveDeal[] }>("deals"),
    ]);
    setBookings(requests.bookings);
    setDeals(negotiations.deals);
    return requests.bookings.length + negotiations.deals.length;
  }
  async function decide(decision: DealDecision) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      await api("deal-decision", decision);
      await reload();
      setStatus("Deal updated.");
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function history() {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      if (!(await reload())) setStatus("You have no requests yet.");
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function request() {
    if (!selected || busy) return;
    setBusy(true);
    setStatus("");
    // Correlation key only: no authentication or authorization relies on this value.
    key.current ||= "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
      /[xy]/g,
      (c) => {
        const r = Math.floor(Math.random() * 16);
        return (c === "x" ? r : (r & 3) | 8).toString(16);
      },
    );
    try {
      const common = {
        listingId: selected.id,
        day,
        idempotencyKey: key.current,
      };
      if (kind === "deal")
        await api("deal-request", {
          ...common,
          guests: Number(guests),
          brief: note,
        });
      else
        await api("reservation", {
          ...common,
          quantity: kind === "performance" ? 1 : Number(quantity),
          note,
          ...(needsAddress(selected.category)
            ? { deliveryAddress, deliveryTime }
            : {}),
        });
      await reload();
      setSelected(null);
      setStatus(
        kind === "deal"
          ? "Your brief was sent. The supplier will reply with an offer."
          : "Request sent. Stock is held only after supplier confirmation. No payment was collected.",
      );
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function cancel(id: string) {
    if (busy) return;
    setBusy(true);
    try {
      await api("booking-decision", { id, decision: "cancelled" });
      await reload();
      setStatus("Pending request cancelled.");
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const kind = selected ? serviceKind(selected.category) : "rental";
  function button(title: string, onPress: () => void, disabled = false) {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={busy || disabled}
        style={[s.button, (busy || disabled) && { opacity: 0.5 }]}
        onPress={onPress}
      >
        <Text style={s.buttonText}>{title}</Text>
      </Pressable>
    );
  }
  return (
    <View>
      <Text style={s.heading}>Real connections.</Text>
      {service && !service.ready && (
        <View>
          <Text style={s.status} accessibilityLiveRegion="polite">
            {service.message}
          </Text>
          {button("Try live service again", () => void checkService())}
          <Text style={s.text}>
            You can keep planning with the inspiration collection while live
            rentals are unavailable.
          </Text>
        </View>
      )}
      <Text style={s.text}>
        Rent places and details, book bands, order flowers, and agree deals with
        caterers and pastry firms. Listings are supplier-entered and not
        independently verified. Sign in from My wedding to send requests.
      </Text>
      <Text style={s.label}>Wedding date · YYYY-MM-DD</Text>
      <TextInput
        style={s.input}
        accessibilityLabel="Rental date"
        value={day}
        maxLength={10}
        onChangeText={(v) => {
          setDay(v);
          key.current = "";
          setListings([]);
          setLoaded(false);
          setSelected(null);
        }}
      />
      <Text style={s.label}>City · leave blank for all cities</Text>
      <TextInput
        style={s.input}
        accessibilityLabel="Rental city"
        value={city}
        maxLength={100}
        onChangeText={setCity}
      />
      {button(busy ? "Working…" : "Find supplier rentals", () => void search())}
      {!!status && (
        <Text style={s.status} accessibilityLiveRegion="polite">
          {status}
        </Text>
      )}
      {loaded && !listings.length && (
        <Text style={s.text}>
          No published rentals match yet. Try another city.
        </Text>
      )}
      {listings.map((listing) => (
        <View style={s.card} key={listing.id}>
          <Text style={s.label}>
            {listing.category} · {listing.city}
          </Text>
          <Text style={s.name}>{listing.title}</Text>
          <Text style={s.text}>
            {listing.businessName} · {listing.contact}
          </Text>
          <Text style={s.text}>{listing.description}</Text>
          <Text style={s.text}>
            {listing.available} of {listing.stock} {stockUnit(listing.category)}{" "}
            available for {day}
          </Text>
          <Text style={s.price}>
            {money(listing.price)} {priceUnit(listing.category)}
          </Text>
          {button(
            {
              rental: "Request this date",
              order: "Order",
              deal: "Ask for an offer",
              performance: "Request this act",
            }[serviceKind(listing.category)],
            () => {
              setSelected(listing);
              setQuantity("1");
              setNote("");
              key.current = "";
            },
            !listing.available,
          )}
        </View>
      ))}
      {selected && (
        <View style={s.card}>
          <Text style={s.name}>{selected.title}</Text>
          <Text style={s.text}>
            For {day}. Availability can change before confirmation.
          </Text>
          {kind !== "performance" && (
            <>
              <Text style={s.label}>
                {kind === "deal" ? "Guests" : "Quantity"}
              </Text>
              <TextInput
                accessibilityLabel={
                  kind === "deal" ? "Number of guests" : "Requested quantity"
                }
                style={s.input}
                value={kind === "deal" ? guests : quantity}
                keyboardType="number-pad"
                onChangeText={(v) => {
                  if (kind === "deal") setGuests(v);
                  else setQuantity(v);
                  key.current = "";
                }}
              />
            </>
          )}
          {needsAddress(selected.category) && (
            <>
              <Text style={s.label}>
                {kind === "order" ? "Delivery address" : "Where to perform"}
              </Text>
              <TextInput
                accessibilityLabel={
                  kind === "order" ? "Delivery address" : "Where to perform"
                }
                style={s.input}
                value={deliveryAddress}
                maxLength={300}
                onChangeText={(v) => {
                  setDeliveryAddress(v);
                  key.current = "";
                }}
              />
              <Text style={s.label}>
                {kind === "order" ? "Deliver by" : "Start time"} · HH:MM
              </Text>
              <TextInput
                accessibilityLabel={
                  kind === "order" ? "Delivery time" : "Start time"
                }
                style={s.input}
                value={deliveryTime}
                maxLength={5}
                onChangeText={(v) => {
                  setDeliveryTime(v);
                  key.current = "";
                }}
              />
            </>
          )}
          <Text style={s.label}>
            {kind === "deal"
              ? "What would you like? Menu, dietary needs, service"
              : "A note for your supplier"}
          </Text>
          <TextInput
            accessibilityLabel="Supplier note"
            style={[s.input, { minHeight: 90 }]}
            multiline
            value={note}
            maxLength={1000}
            onChangeText={(v) => {
              setNote(v);
              key.current = "";
            }}
          />
          <Text style={s.price}>
            {money(
              selected.price *
                (Number(kind === "deal" ? guests : quantity) || 0),
            )}{" "}
            {kind === "deal" ? "guide total" : "estimated total"}
          </Text>
          {button("Send request", () => void request())}
          {button("Keep browsing", () => setSelected(null))}
        </View>
      )}
      <Text style={s.heading}>Your requests</Text>
      {button("Refresh my requests", () => void history())}
      {deals.map((deal) => (
        <WeddingDeal
          key={`${deal.id}:${deal.revision}`}
          deal={deal}
          busy={busy}
          onDecide={(decision) => void decide(decision)}
        />
      ))}
      {bookings.map((booking) => (
        <View style={s.card} key={booking.id}>
          <Text style={s.label}>{bookingLabels[booking.status]}</Text>
          <Text style={s.name}>{booking.title}</Text>
          <Text style={s.text}>
            {booking.businessName} · {booking.contact} · {booking.day} ·{" "}
            {booking.quantity} units
          </Text>
          <Text style={s.price}>{money(booking.total)}</Text>
          {booking.deliveryAddress && (
            <Text style={s.text}>
              {booking.deliveryTime} at {booking.deliveryAddress}
            </Text>
          )}
          {booking.note && <Text style={s.text}>{booking.note}</Text>}
          {booking.status === "pending" &&
            button("Cancel pending request", () => void cancel(booking.id))}
          {booking.status === "confirmed" && (
            <Text style={s.text}>
              Supplier-confirmed. Arrange payment, fulfillment and cancellation
              terms directly with the supplier.
            </Text>
          )}
        </View>
      ))}
      <Text style={s.text}>
        Rent out a place, perform or run a shop? Register and manage it in the
        web app’s dashboard. This app does not collect payments.
      </Text>
    </View>
  );
}
const s = StyleSheet.create({
  heading: { fontSize: 29, color: "#304638", marginVertical: 18 },
  text: { color: "#7c876f", fontSize: 12, lineHeight: 21, marginVertical: 7 },
  label: { color: "#7c876f", fontSize: 10, marginTop: 12, marginBottom: 5 },
  input: {
    color: "#304638",
    padding: 13,
    borderWidth: 1,
    borderColor: "#dce2d1",
    borderRadius: 5,
    backgroundColor: "#fffdf8",
  },
  button: {
    backgroundColor: "#304638",
    padding: 14,
    borderRadius: 5,
    marginVertical: 8,
  },
  buttonText: { color: "white", fontSize: 12 },
  card: {
    backgroundColor: "#fffdf8",
    padding: 18,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: "#dce2d1",
    marginVertical: 12,
  },
  name: { color: "#304638", fontSize: 23, marginVertical: 10 },
  price: { color: "#304638", fontSize: 15, marginVertical: 10 },
  status: {
    color: "#304638",
    backgroundColor: "#eaf0df",
    padding: 15,
    borderRadius: 5,
    fontSize: 12,
    lineHeight: 21,
  },
});
