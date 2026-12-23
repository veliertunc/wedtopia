"use client";

import Link from "next/link";

import type { CartItem } from "@acme/api/weddings/marketplace";
import { money } from "@acme/api/weddings/domain";
import {
  cartTotal,
  needsAddress,
  serviceKind,
} from "@acme/api/weddings/marketplace";

import { detailsPath } from "../_lib/sections";

export default function CartLines({
  items,
  onRemove,
}: {
  items: CartItem[];
  onRemove?: (key: string) => void;
}) {
  const offers = items.filter((i) => serviceKind(i.category) === "deal").length;
  return (
    <>
      <ul className="ws-lines">
        {items.map((item) => {
          const kind = serviceKind(item.category);
          return (
            <li key={item.key}>
              <div>
                <h2>
                  <Link href={detailsPath({ ...item, id: item.listingId })}>
                    {item.title}
                  </Link>
                </h2>
                <p>
                  {item.businessName} · {item.day} ·{" "}
                  {kind === "deal"
                    ? `${item.guests} guests`
                    : item.category === "Venues"
                      ? "whole day"
                      : kind === "performance"
                        ? item.category
                        : `${item.quantity} × ${money(item.price)}`}
                </p>
                {needsAddress(item.category) && (
                  <p>
                    {kind === "order" ? "Deliver by" : "Starts at"}{" "}
                    {item.deliveryTime}, {item.deliveryAddress}
                  </p>
                )}
                {item.note && <p className="ws-text">{item.note}</p>}
              </div>
              <div className="ws-line-end">
                <strong>
                  {kind === "deal"
                    ? "Price by offer"
                    : money(item.price * item.quantity)}
                </strong>
                {onRemove && (
                  <button
                    className="w-link"
                    aria-label={`Remove ${item.title}`}
                    onClick={() => onRemove(item.key)}
                  >
                    Remove
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="ws-total">
        Total <strong>{money(cartTotal(items))}</strong>
      </p>
      {offers > 0 && (
        <p>
          {offers === 1 ? "One service is" : `${offers} services are`} priced by
          the supplier's offer and not in this total.
        </p>
      )}
    </>
  );
}
