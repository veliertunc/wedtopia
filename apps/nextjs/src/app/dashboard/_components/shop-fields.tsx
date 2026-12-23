import type { Shop } from "@acme/api/weddings/marketplace";

export type ShopProfile = Pick<
  Shop,
  "name" | "description" | "contact" | "city"
>;
/** The public shop details, shared by registration and the dashboard. */
export default function ShopFields({
  value,
  onChange,
}: {
  value: ShopProfile;
  onChange: (value: ShopProfile) => void;
}) {
  return (
    <div className="w-plan-fields">
      <label>
        Shop name
        <input
          required
          minLength={2}
          maxLength={120}
          autoComplete="organization"
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
        />
      </label>
      <label>
        City
        <input
          required
          minLength={2}
          maxLength={100}
          value={value.city}
          onChange={(e) => onChange({ ...value, city: e.target.value })}
        />
      </label>
      <label className="ws-wide">
        Public contact
        <input
          required
          minLength={3}
          maxLength={200}
          placeholder="Business email, phone or website"
          value={value.contact}
          onChange={(e) => onChange({ ...value, contact: e.target.value })}
        />
      </label>
      <label className="ws-wide">
        About the shop
        <textarea
          required
          minLength={20}
          maxLength={2000}
          placeholder="What you make or rent out, and what makes it special"
          value={value.description}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
        />
      </label>
    </div>
  );
}
