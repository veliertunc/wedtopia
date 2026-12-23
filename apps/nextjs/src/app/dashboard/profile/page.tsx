"use client";

import { useState } from "react";
import Link from "next/link";

import type { Shop } from "@acme/api/weddings/marketplace";
import { businessKinds } from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import type { ShopProfile } from "../_components/shop-fields";
import * as ui from "~/app/_components/ui";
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
      className={ui.formCard}
      onSubmit={(event) => {
        event.preventDefault();
        void save(
          "shop-profile",
          { id: shop.id, kind, ...profile },
          "Details saved.",
        );
      }}
    >
      <div className={ui.fields}>
        <label className={cn(ui.field, "col-span-full")}>
          What you mainly offer
          <select
            className={ui.input}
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
      <div className={ui.actions}>
        <button className={ui.darkButton} disabled={busy}>
          Save
        </button>
        {visible && (
          <Link className={ui.textLink} href={`/shops/${shop.id}`}>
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
      <h1 className={ui.pageTitle}>Details</h1>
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
