"use client";

import { useState } from "react";
import Link from "next/link";

import type { Shop } from "@acme/api/weddings/marketplace";

import type { ShopProfile } from "../_components/shop-fields";
import ShopFields from "../_components/shop-fields";
import { useShop } from "../_lib/shop-data";

function ProfileForm({ shop, visible }: { shop: Shop; visible: boolean }) {
  const { busy, save } = useShop();
  const [profile, setProfile] = useState<ShopProfile>({
    name: shop.name,
    city: shop.city,
    contact: shop.contact,
    description: shop.description,
  });
  return (
    <form
      className="ws-form"
      onSubmit={(event) => {
        event.preventDefault();
        void save("shop-profile", { id: shop.id, ...profile }, "Shop saved.");
      }}
    >
      <ShopFields value={profile} onChange={setProfile} />
      <div className="w-modal-actions">
        <button className="w-button w-dark" disabled={busy}>
          Save
        </button>
        {visible && (
          <Link className="w-link" href={`/shops/${shop.id}`}>
            See my public page
          </Link>
        )}
      </div>
    </form>
  );
}
export default function ProfilePage() {
  const { data } = useShop();
  return (
    <>
      <h1>Shop details</h1>
      <p>
        Couples see these on your page. A new name or contact also appears on
        all your products; past orders keep the old ones.
      </p>
      {data.shops.map((shop) => (
        <ProfileForm
          key={shop.id}
          shop={shop}
          visible={data.listings.some(
            (l) => l.published && l.shopId === shop.id,
          )}
        />
      ))}
    </>
  );
}
