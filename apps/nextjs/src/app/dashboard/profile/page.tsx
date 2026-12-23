"use client";

import { useState } from "react";
import Link from "next/link";

import type { Shop } from "@acme/api/weddings/marketplace";
import { businessKinds } from "@acme/api/weddings/marketplace";

import type { ShopProfile } from "../_components/shop-fields";
import ShopFields from "../_components/shop-fields";
import { businessWords } from "../_lib/business";
import { useShop } from "../_lib/shop-data";

function ProfileForm({ shop, visible }: { shop: Shop; visible: boolean }) {
  const { busy, save } = useShop();
  const [profile, setProfile] = useState<ShopProfile>({
    name: shop.name,
    city: shop.city,
    contact: shop.contact,
    description: shop.description,
  });
  const [kind, setKind] = useState(shop.kind);
  return (
    <form
      className="ws-form"
      onSubmit={(event) => {
        event.preventDefault();
        void save(
          "shop-profile",
          { id: shop.id, kind, ...profile },
          "Details saved.",
        );
      }}
    >
      <div className="w-plan-fields">
        <label className="ws-wide">
          What you mainly offer
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as Shop["kind"])}
          >
            {businessKinds.map((value) => (
              <option key={value} value={value}>
                {businessWords[value].type}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ShopFields kind={kind} value={profile} onChange={setProfile} />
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
  const { data, words } = useShop();
  return (
    <>
      <h1>Details</h1>
      <p>
        Couples see these on your page. A new name or contact also appears on
        all your {words.items}; past orders keep the old ones.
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
