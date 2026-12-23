import Link from "next/link";

import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";

export default function EmptyCart() {
  return (
    <div className={ui.empty}>
      <h2 className={ui.title}>Your cart is empty.</h2>
      <p className="m-[15px]">
        Start with a place, or find a band, or visit the shops for flowers, food
        and dress.
      </p>
      <div className={cn(ui.actions, "justify-center")}>
        <Link className={ui.darkButton} href="/places">
          Find a place
        </Link>
        <Link className={ui.outlineButton} href="/shops">
          Visit shops
        </Link>
      </div>
    </div>
  );
}
