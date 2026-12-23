"use client";

import Link from "next/link";

import { money } from "@acme/api/weddings/domain";
import { awaitingShop } from "@acme/api/weddings/marketplace";

import { useShop } from "./_lib/shop-data";

export default function OverviewPage() {
  const { data, shop, words } = useShop();
  const today = new Date().toISOString().slice(0, 10);
  const waiting = awaitingShop(data);
  const upcoming = [
    ...data.bookings
      .filter((b) => b.status === "confirmed")
      .map((b) => ({ ...b, detail: `${b.quantity} booked`, amount: b.total })),
    ...data.deals
      .filter((d) => d.status === "accepted")
      .map((d) => ({ ...d, detail: `${d.guests} guests` })),
  ]
    .filter((event) => event.day >= today)
    .sort((a, b) => a.day.localeCompare(b.day));
  const published = data.listings.filter((l) => l.published).length;
  const waitingCount = waiting.bookings.length + waiting.deals.length;
  return (
    <>
      <h1>{shop.name}</h1>
      <div className="w-modal-actions">
        <Link className="w-button w-dark" href="/dashboard/products/new">
          Add {words.item === "act" ? "an" : "a"} {words.item}
        </Link>
        {published > 0 && (
          <Link className="w-button w-outline" href={`/shops/${shop.id}`}>
            See my public page
          </Link>
        )}
      </div>
      {!published && (
        <p className="wm-status">
          {data.listings.length
            ? `Couples cannot see you until you publish one of your ${words.items}.`
            : `You are registered. Add your first ${words.item} so couples can find you.`}
        </p>
      )}
      <dl className="wd-stats">
        <div>
          <dt>Waiting for your answer</dt>
          <dd>
            <Link href="/dashboard/orders">{waitingCount}</Link>
          </dd>
        </div>
        <div>
          <dt>Upcoming dates</dt>
          <dd>{new Set(upcoming.map((event) => event.day)).size}</dd>
        </div>
        <div>
          <dt>Published {words.items}</dt>
          <dd>
            <Link href="/dashboard/products">
              {published} of {data.listings.length}
            </Link>
          </dd>
        </div>
        <div>
          <dt>Confirmed sales, all time</dt>
          <dd>{money(data.confirmedTotal)}</dd>
        </div>
      </dl>
      <section>
        <h2>Coming up</h2>
        {!upcoming.length && <p>Confirmed orders and deals appear here.</p>}
        <ul className="ws-lines">
          {upcoming.slice(0, 10).map((event) => (
            <li key={event.id}>
              <div>
                <strong>{event.day}</strong>
                <p>
                  {event.title} · {event.detail}
                </p>
                <p>
                  {[event.customer?.name, event.customer?.email]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <strong>{money(event.amount ?? 0)}</strong>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
