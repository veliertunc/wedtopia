"use client";

import { useState } from "react";
import Link from "next/link";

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
      {status && <p role="alert">{status}</p>}
      <div className="w-modal-actions">
        <Link className="w-button w-dark" href="/cart/purchase">
          Go to checkout
        </Link>
        <Link className="w-button w-outline" href="/shops">
          Keep shopping
        </Link>
      </div>
    </>
  );
}
