import Link from "next/link";

export default function StorefrontNotFound() {
  return (
    <div className="w-empty">
      <h1>We could not find that.</h1>
      <p>It may have been unpublished by its supplier.</p>
      <div className="w-modal-actions ws-center">
        <Link className="w-button w-dark" href="/places">
          See places
        </Link>
        <Link className="w-button w-outline" href="/shops">
          See shops
        </Link>
      </div>
    </div>
  );
}
