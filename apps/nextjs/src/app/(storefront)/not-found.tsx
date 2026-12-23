import Link from "next/link";

import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";

export default function StorefrontNotFound() {
  return (
    <div className={ui.empty}>
      <h1 className={ui.pageTitle}>We could not find that.</h1>
      <p className="m-[15px]">It may have been unpublished by its supplier.</p>
      <div className={cn(ui.actions, "justify-center")}>
        <Link className={ui.darkButton} href="/places">
          See places
        </Link>
        <Link className={ui.outlineButton} href="/shops">
          See shops
        </Link>
      </div>
    </div>
  );
}
