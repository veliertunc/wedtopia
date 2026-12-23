"use client";

import { useState } from "react";

import type { Shop } from "@acme/api/weddings/marketplace";

export type ShopProfile = Pick<Shop, "id" | "description" | "contact" | "city">;
export default function ShopForm({
  shop,
  busy,
  onSave,
}: {
  shop: Shop;
  busy: boolean;
  onSave: (profile: ShopProfile) => void;
}) {
  const [description, setDescription] = useState(shop.description);
  const [contact, setContact] = useState(shop.contact);
  const [city, setCity] = useState(shop.city);
  return (
    <form
      className="wm-request"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ id: shop.id, description, contact, city });
      }}
    >
      <h3>{shop.name}</h3>
      <div className="w-plan-fields">
        <label>
          Public contact
          <input
            required
            minLength={3}
            maxLength={200}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
          />
        </label>
        <label>
          City
          <input
            required
            minLength={2}
            maxLength={100}
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
        </label>
        <label style={{ gridColumn: "1 / -1" }}>
          About the shop
          <textarea
            required
            minLength={20}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
      </div>
      <div className="w-modal-actions">
        <button className="w-button w-dark" disabled={busy}>
          Save shop
        </button>
        <a className="w-link" href={`/shops/${shop.id}`}>
          View shop page
        </a>
      </div>
    </form>
  );
}
