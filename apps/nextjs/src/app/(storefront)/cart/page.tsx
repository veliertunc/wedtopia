import type { Metadata } from "next";

import * as ui from "~/app/_components/ui";
import CartView from "./cart-view";

export const metadata: Metadata = { title: "Your cart — Wedtopia" };
export default function CartPage() {
  return (
    <>
      <h1 className={ui.pageTitle}>Your cart</h1>
      <CartView />
    </>
  );
}
