"use client";

import { useState } from "react";
import Link from "next/link";

import * as ui from "~/app/_components/ui";
import CartLines from "../_components/cart-lines";
import EmptyCart from "../_components/empty-cart";
import { removeFromCart, useCart, useCartReady } from "../_lib/cart-store";

export default function CartView() {
  const cart = useCart();
  const ready = useCartReady();
  const [status, setStatus] = useState("");
  if (!ready) return <p>Opening your cart…</p>;
  if (!cart.length) return <EmptyCart />;
  return (
    <>
      <CartLines
        items={cart}
        onRemove={(key) => {
          try {
            removeFromCart([key]);
          } catch (error) {
            setStatus((error as Error).message);
          }
        }}
      />
      {status && (
        <p className="text-alert" role="alert">
          {status}
        </p>
      )}
      <div className={ui.actions}>
        <Link className={ui.darkButton} href="/cart/purchase">
          Go to checkout
        </Link>
        <Link className={ui.outlineButton} href="/shops">
          Keep shopping
        </Link>
      </div>
    </>
  );
}
