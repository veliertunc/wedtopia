"use client";

export default function StorefrontError({ reset }: { reset: () => void }) {
  return (
    <div className="w-empty">
      <h1>The booking service is unavailable.</h1>
      <p>Your cart is safe on this device. Please try again in a moment.</p>
      <button className="w-button w-dark" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
