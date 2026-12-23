"use client";

import Link from "next/link";

import type { CartItem } from "@acme/api/weddings/marketplace";
import { money } from "@acme/api/weddings/domain";
import {
  cartTotal,
  needsAddress,
  serviceKind,
} from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";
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
      <ul className={ui.lines}>
        {items.map((item) => {
          const kind = serviceKind(item.category);
          return (
            <li className={ui.line} key={item.key}>
              <div className="min-w-0">
                <h2 className={ui.title}>
                  <Link href={detailsPath({ ...item, id: item.listingId })}>
                    {item.title}
                  </Link>
                </h2>
                <p className={ui.lineText}>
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
                  <p className={ui.lineText}>
                    {kind === "order" ? "Deliver by" : "Starts at"}{" "}
                    {item.deliveryTime}, {item.deliveryAddress}
                  </p>
                )}
                {item.note && (
                  <p className={cn(ui.bodyText, "mt-1.5")}>{item.note}</p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2.5">
                <strong>
                  {kind === "deal"
                    ? "Price by offer"
                    : money(item.price * item.quantity)}
                </strong>
                {onRemove && (
                  <button
                    className={cn(ui.textLink, "py-1.5")}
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
      <p className="mt-[22px] mb-2 text-[18px]">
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
