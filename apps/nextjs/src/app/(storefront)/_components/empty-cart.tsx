import Link from "next/link";

export default function EmptyCart() {
  return (
    <div className="w-empty">
      <h2>Your cart is empty.</h2>
      <p>
        Start with a place, or find a band, or visit the shops for flowers, food
        and dress.
      </p>
      <div className="w-modal-actions ws-center">
        <Link className="w-button w-dark" href="/places">
          Find a place
        </Link>
        <Link className="w-button w-outline" href="/shops">
          Visit shops
        </Link>
      </div>
    </div>
  );
}
