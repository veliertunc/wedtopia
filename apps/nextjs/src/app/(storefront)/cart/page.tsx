import type { Metadata } from "next";

import CartView from "./cart-view";

export const metadata: Metadata = { title: "Your cart — Wedtopia" };
export default function CartPage() {
  return (
    <>
      <h1>Your cart</h1>
      <CartView />
    </>
  );
}
