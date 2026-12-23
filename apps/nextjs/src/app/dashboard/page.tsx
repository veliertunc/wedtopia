"use client";

import Link from "next/link";

import { money } from "@acme/api/weddings/domain";
import { awaitingShop } from "@acme/api/weddings/marketplace";

import * as ui from "~/app/_components/ui";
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
      <h1 className={ui.pageTitle}>{shop.name}</h1>
      <div className={ui.actions}>
        <Link className={ui.darkButton} href="/dashboard/products/new">
          Add {words.item === "act" ? "an" : "a"} {words.item}
        </Link>
        {published > 0 && (
          <Link className={ui.outlineButton} href={`/shops/${shop.id}`}>
            See my public page
          </Link>
        )}
      </div>
      {!published && (
        <p className={ui.status}>
          {data.listings.length
            ? `Couples cannot see you until you publish one of your ${words.items}.`
            : `You are registered. Add your first ${words.item} so couples can find you.`}
        </p>
      )}
      <dl className="border-line my-[35px] grid grid-cols-4 gap-[25px] border-y py-[25px] max-[900px]:grid-cols-2">
        <div>
          <dt className="text-soft">Waiting for your answer</dt>
          <dd className="font-display mt-2 text-[28px]/[1.2] wrap-anywhere">
            <Link href="/dashboard/orders">{waitingCount}</Link>
          </dd>
        </div>
        <div>
          <dt className="text-soft">Upcoming dates</dt>
          <dd className="font-display mt-2 text-[28px]/[1.2] wrap-anywhere">
            {new Set(upcoming.map((event) => event.day)).size}
          </dd>
        </div>
        <div>
          <dt className="text-soft">Published {words.items}</dt>
          <dd className="font-display mt-2 text-[28px]/[1.2] wrap-anywhere">
            <Link href="/dashboard/products">
              {published} of {data.listings.length}
            </Link>
          </dd>
        </div>
        <div>
          <dt className="text-soft">Confirmed sales, all time</dt>
          <dd className="font-display mt-2 text-[28px]/[1.2] wrap-anywhere">
            {money(data.confirmedTotal)}
          </dd>
        </div>
      </dl>
      <section>
        <h2 className={ui.sectionTitle}>Coming up</h2>
        {!upcoming.length && (
          <p className="text-soft leading-[1.9]">
            Confirmed orders and deals appear here.
          </p>
        )}
        <ul className={ui.lines}>
          {upcoming.slice(0, 10).map((event) => (
            <li className={ui.line} key={event.id}>
              <div className="min-w-0">
                <strong className="font-medium">{event.day}</strong>
                <p className={ui.lineText}>
                  {event.title} · {event.detail}
                </p>
                <p className={ui.lineText}>
                  {[event.customer?.name, event.customer?.email]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <strong className="font-medium">
                {money(event.amount ?? 0)}
              </strong>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
