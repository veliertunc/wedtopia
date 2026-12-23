"use client";

import { useState } from "react";

import { awaitingShop } from "@acme/api/weddings/marketplace";

import * as ui from "~/app/_components/ui";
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
      <h1 className={ui.pageTitle}>Orders</h1>
      <div className="mb-[26px] flex flex-wrap gap-3 max-[550px]:gap-[7px] max-[550px]:[&>.border]:p-3">
        {views.map((value) => (
          <button
            key={value}
            className={value === view ? ui.darkButton : ui.outlineButton}
            aria-pressed={value === view}
            onClick={() => setView(value)}
          >
            {value}
          </button>
        ))}
        <button
          className={ui.textLink}
          disabled={busy}
          onClick={() => void reload()}
        >
          Refresh
        </button>
      </div>
      {!bookings.length && !deals.length && (
        <div className={ui.empty}>
          <h2 className={ui.title}>
            {view === "To answer" ? "You are all caught up." : "Nothing yet."}
          </h2>
          <p className="m-[15px]">New requests from couples appear here.</p>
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
