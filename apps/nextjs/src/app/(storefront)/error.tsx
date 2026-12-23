"use client";

import * as ui from "~/app/_components/ui";

export default function StorefrontError({ reset }: { reset: () => void }) {
  return (
    <div className={ui.empty}>
      <h1 className={ui.pageTitle}>The booking service is unavailable.</h1>
      <p className="m-[15px]">
        Your cart is safe on this device. Please try again in a moment.
      </p>
      <button className={ui.darkButton} onClick={reset}>
        Try again
      </button>
    </div>
  );
}
