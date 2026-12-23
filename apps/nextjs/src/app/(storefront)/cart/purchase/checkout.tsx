"use client";

import { useState } from "react";
import Link from "next/link";

import type { LiveBooking, LiveDeal } from "@acme/api/weddings/marketplace";
import { money } from "@acme/api/weddings/domain";
import { checkoutRequest } from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";
import { authClient } from "~/auth/client";
import CartLines from "../../_components/cart-lines";
import EmptyCart from "../../_components/empty-cart";
import { removeFromCart, useCart, useCartReady } from "../../_lib/cart-store";
import SignInPanel from "../../../weddings/sign-in-panel";

interface Order {
  bookings: LiveBooking[];
  deals: LiveDeal[];
  total: number;
}
export default function Checkout({
  discordEnabled,
}: {
  discordEnabled: boolean;
}) {
  const cart = useCart();
  const ready = useCartReady();
  const { data: session } = authClient.useSession();
  const [order, setOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function placeOrder() {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch("/api/weddings/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(checkoutRequest(cart)),
        signal: AbortSignal.timeout(30000),
      });
      const result = (await response.json()) as Order & {
        error?: string;
        details?: string[];
      };
      if (!response.ok) {
        setStatus(
          result.details?.[0] ?? result.error ?? "Your order was not placed.",
        );
        return;
      }
      setOrder(result);
      removeFromCart(cart.map((item) => item.key));
    } catch {
      setStatus(
        "We could not confirm your order. Trying again is safe and will not order twice.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (order)
    return (
      <section className={ui.status} role="status">
        <h2 className={cn(ui.title, "mt-[5px]")}>
          Your order is with the suppliers.
        </h2>
        <ul className="my-3.5">
          {order.bookings.map((booking) => (
            <li key={booking.id}>
              {booking.title}, {booking.day}: {money(booking.total)}, awaiting
              confirmation
            </li>
          ))}
          {order.deals.map((deal) => (
            <li key={deal.id}>
              {deal.title}, {deal.day}: awaiting the supplier's offer
            </li>
          ))}
        </ul>
        <p className="text-soft mb-[18px] leading-[1.9]">
          Total {money(order.total)}. Nothing has been charged. Dates are held
          once each supplier confirms.
        </p>
        <Link className={ui.darkButton} href="/weddings/marketplace">
          Follow my requests
        </Link>
      </section>
    );
  if (!ready) return <p>Opening your cart…</p>;
  if (!cart.length) return <EmptyCart />;
  return (
    <>
      <CartLines items={cart} />
      <SignInPanel
        discordEnabled={discordEnabled}
        callbackURL="/cart/purchase"
      />
      <p>
        No payment is taken now. Each supplier confirms your date first, then
        arranges payment with you. They receive your name, and your email
        address once they confirm.
      </p>
      {status && (
        <p className={ui.status} role="alert">
          {status}
        </p>
      )}
      <div className={ui.actions}>
        <button
          className={ui.darkButton}
          disabled={busy || !session}
          onClick={() => void placeOrder()}
        >
          {busy
            ? "Placing your order…"
            : session
              ? "Place order"
              : "Sign in to place your order"}
        </button>
        <Link className={ui.outlineButton} href="/cart">
          Edit cart
        </Link>
      </div>
    </>
  );
}
