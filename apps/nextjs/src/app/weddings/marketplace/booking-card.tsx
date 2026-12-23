import type { LiveBooking } from "@acme/api/weddings/marketplace";
import { money } from "@acme/api/weddings/domain";
import { bookingLabels } from "@acme/api/weddings/marketplace";

import * as ui from "~/app/_components/ui";

export default function BookingCard({
  booking,
  actor,
  busy,
  onDecide,
}: {
  booking: LiveBooking;
  actor: "renter" | "supplier";
  busy: boolean;
  onDecide: (decision: "confirmed" | "declined" | "cancelled") => void;
}) {
  const supplier = actor === "supplier";
  return (
    <article className={ui.request}>
      <div>
        <span className={ui.eyebrow}>
          {supplier && booking.status === "pending"
            ? "Awaiting your answer"
            : bookingLabels[booking.status]}
        </span>
        <h3 className={ui.requestTitle}>{booking.title}</h3>
        <p className={ui.requestText}>
          {supplier
            ? [booking.customer?.name, booking.customer?.email]
                .filter(Boolean)
                .join(" · ")
            : `${booking.businessName} · ${booking.contact}`}{" "}
          · {booking.day} · {booking.quantity} booked
        </p>
        {booking.deliveryAddress && (
          <p className={ui.requestText}>
            {booking.deliveryTime} at {booking.deliveryAddress}
          </p>
        )}
        <strong>{money(booking.total)}</strong>
        <small className="mt-2 block text-[12px] text-[#8a947e]">
          Request {booking.id.slice(0, 8)} · no online payment
        </small>
        {booking.note && (
          <p className="text-soft rounded-[4px] bg-[#f2f4ea] p-3 leading-[1.8] wrap-anywhere whitespace-pre-wrap">
            {booking.note}
          </p>
        )}
      </div>
      {booking.status === "pending" && (
        <div className={ui.actions}>
          {supplier ? (
            <>
              <button
                className={ui.darkButton}
                disabled={busy}
                onClick={() => onDecide("confirmed")}
              >
                Confirm
              </button>
              <button
                className={ui.outlineButton}
                disabled={busy}
                onClick={() => onDecide("declined")}
              >
                Decline
              </button>
            </>
          ) : (
            <button
              className={ui.outlineButton}
              disabled={busy}
              onClick={() => onDecide("cancelled")}
            >
              Cancel pending request
            </button>
          )}
        </div>
      )}
      {booking.status === "confirmed" && (
        <p className={ui.requestText}>
          Confirmed for this date. Arrange handover, payment and cancellation
          terms directly before proceeding.
        </p>
      )}
    </article>
  );
}
