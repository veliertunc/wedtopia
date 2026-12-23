"use client";

import { useState } from "react";

import { awaitingShop } from "@acme/api/weddings/marketplace";

import { useShop } from "../_lib/shop-data";
import BookingCard from "../../weddings/marketplace/booking-card";
import DealCard from "../../weddings/marketplace/deal-card";

const views = ["To answer", "Confirmed", "All"] as const;
export default function OrdersPage() {
  const { data, busy, save, reload } = useShop();
  const [view, setView] = useState<(typeof views)[number]>("To answer");
  const { bookings, deals } =
    view === "To answer"
      ? awaitingShop(data)
      : view === "Confirmed"
        ? {
            bookings: data.bookings.filter((b) => b.status === "confirmed"),
            deals: data.deals.filter((d) => d.status === "accepted"),
          }
        : data;
  return (
    <>
      <h1>Orders</h1>
      <div className="wm-tabs">
        {views.map((value) => (
          <button
            key={value}
            className={`w-button ${value === view ? "w-dark" : "w-outline"}`}
            aria-pressed={value === view}
            onClick={() => setView(value)}
          >
            {value}
          </button>
        ))}
        <button
          className="w-link"
          disabled={busy}
          onClick={() => void reload()}
        >
          Refresh
        </button>
      </div>
      {!bookings.length && !deals.length && (
        <div className="w-empty">
          <h2>
            {view === "To answer" ? "You are all caught up." : "Nothing yet."}
          </h2>
          <p>New requests from couples appear here.</p>
        </div>
      )}
      {deals.map((deal) => (
        <DealCard
          // A new revision means new terms, so start with an empty reply form.
          key={`${deal.id}:${deal.revision}`}
          deal={deal}
          actor="supplier"
          busy={busy}
          onDecide={(decision) =>
            void save("deal-decision", decision, "Deal updated.")
          }
        />
      ))}
      {bookings.map((booking) => (
        <BookingCard
          key={booking.id}
          booking={booking}
          actor="supplier"
          busy={busy}
          onDecide={(decision) =>
            void save(
              "booking-decision",
              { id: booking.id, decision },
              `Order ${decision}.`,
            )
          }
        />
      ))}
    </>
  );
}
