import type { LiveBooking } from "@acme/api/weddings/marketplace";
import { money } from "@acme/api/weddings/domain";
import { bookingLabels } from "@acme/api/weddings/marketplace";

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
    <article className="wm-request">
      <div>
        <span className="w-eyebrow w-green">
          {supplier && booking.status === "pending"
            ? "Awaiting your answer"
            : bookingLabels[booking.status]}
        </span>
        <h3>{booking.title}</h3>
        <p>
          {supplier
            ? [booking.customer?.name, booking.customer?.email]
                .filter(Boolean)
                .join(" · ")
            : `${booking.businessName} · ${booking.contact}`}{" "}
          · {booking.day} · {booking.quantity}{" "}
          {booking.deliveryAddress ? "item" : "unit"}
          {booking.quantity === 1 ? "" : "s"}
        </p>
        {booking.deliveryAddress && (
          <p>
            Deliver by {booking.deliveryTime} to {booking.deliveryAddress}
          </p>
        )}
        <strong>{money(booking.total)}</strong>
        <small>Request {booking.id.slice(0, 8)} · no online payment</small>
        {booking.note && <p className="wm-note">{booking.note}</p>}
      </div>
      {booking.status === "pending" && (
        <div className="w-modal-actions">
          {supplier ? (
            <>
              <button
                className="w-button w-dark"
                disabled={busy}
                onClick={() => onDecide("confirmed")}
              >
                Confirm
              </button>
              <button
                className="w-button w-outline"
                disabled={busy}
                onClick={() => onDecide("declined")}
              >
                Decline
              </button>
            </>
          ) : (
            <button
              className="w-button w-outline"
              disabled={busy}
              onClick={() => onDecide("cancelled")}
            >
              Cancel pending request
            </button>
          )}
        </div>
      )}
      {booking.status === "confirmed" && (
        <p>
          Confirmed for this date. Arrange handover, payment and cancellation
          terms directly before proceeding.
        </p>
      )}
    </article>
  );
}
