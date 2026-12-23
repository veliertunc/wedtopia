import type { BusinessKind, Shop } from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";
import { businessWords } from "../_lib/business";

export type ShopProfile = Pick<
  Shop,
  "name" | "description" | "contact" | "city"
>;
/** The public business details, shared by registration and the dashboard. */
export default function ShopFields({
  kind,
  value,
  onChange,
}: {
  kind: BusinessKind;
  value: ShopProfile;
  onChange: (value: ShopProfile) => void;
}) {
  const words = businessWords[kind];
  return (
    <div className={ui.fields}>
      <label className={ui.field}>
        {words.name}
        <input
          className={ui.input}
          required
          minLength={2}
          maxLength={120}
          autoComplete="organization"
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
        />
      </label>
      <label className={ui.field}>
        City
        <input
          className={ui.input}
          required
          minLength={2}
          maxLength={100}
          value={value.city}
          onChange={(e) => onChange({ ...value, city: e.target.value })}
        />
      </label>
      <label className={cn(ui.field, "col-span-full")}>
        Public contact
        <input
          className={ui.input}
          required
          minLength={3}
          maxLength={200}
          placeholder="Business email, phone or website"
          value={value.contact}
          onChange={(e) => onChange({ ...value, contact: e.target.value })}
        />
      </label>
      <label className={cn(ui.field, "col-span-full")}>
        About, at least 20 characters
        <textarea
          className={ui.textarea}
          required
          minLength={20}
          maxLength={2000}
          placeholder={words.about}
          value={value.description}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
        />
      </label>
    </div>
  );
}
