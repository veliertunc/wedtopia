"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import type { LiveRental } from "@acme/api/weddings/marketplace";
import {
  businessKinds,
  categoryKind,
  hostsGuests,
  kindCategories,
  priceUnit,
  serviceKind,
  stockUnit,
} from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import type { Photo } from "../_lib/photos";
import * as ui from "~/app/_components/ui";
import { businessWords, capital } from "../_lib/business";
import { savePhotos } from "../_lib/photos";
import { useShop } from "../_lib/shop-data";
import { api } from "../../weddings/api";
import PhotoPicker from "./photo-picker";

const howItWorks = {
  rental: "Couples ask for a date and you confirm it.",
  order: "Couples choose a quantity, delivery address and time. You confirm.",
  deal: "Couples describe what they want and you reply with a total price.",
  performance: "Couples tell you the date, place and start time. You confirm.",
};
/** Adds a product, optionally from a copy, or edits an existing one. */
export default function ProductForm({
  sourceId,
  copy = false,
}: {
  sourceId?: string;
  copy?: boolean;
}) {
  const { data, shop, words } = useShop();
  const source = data.listings.find((l) => l.id === sourceId);
  // Most shops sell one kind of thing, so start from the last one added.
  const latest = data.listings[0];
  if (sourceId && !source)
    return (
      <div className={ui.empty}>
        <h1 className={ui.pageTitle}>We could not find that {words.item}.</h1>
        <Link className={ui.darkButton} href="/dashboard/products">
          All {words.items}
        </Link>
      </div>
    );
  return (
    <Fields
      key={`${sourceId}:${copy}`}
      editing={copy ? undefined : source}
      shopId={source?.shopId ?? shop.id}
      initial={{
        title: source ? `${source.title}${copy ? " (copy)" : ""}` : "",
        category:
          source?.category ?? latest?.category ?? kindCategories[shop.kind][0],
        city: source?.city ?? shop.city,
        description: source?.description ?? "",
        price: source ? String(source.price) : "",
        stock: String(source?.stock ?? 1),
        capacity: String(source?.capacity ?? 100),
      }}
      initialPhotos={(source?.photos ?? []).map((key) => ({
        kind: copy ? "copy" : "saved",
        key,
      }))}
    />
  );
}
type Values = Record<
  | "title"
  | "category"
  | "city"
  | "description"
  | "price"
  | "stock"
  | "capacity",
  string
>;
function Fields({
  initial,
  initialPhotos,
  editing,
  shopId,
}: {
  initial: Values;
  initialPhotos: Photo[];
  editing?: LiveRental;
  shopId: string;
}) {
  const router = useRouter();
  const { busy, run, shop, words } = useShop();
  const [values, setValues] = useState(initial);
  const [photos, setPhotos] = useState(initialPhotos);
  // Saving while photos are still being prepared would leave some out.
  const [reading, setReading] = useState(false);
  const set = (name: keyof Values) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [name]: event.target.value }));
  const guests = hostsGuests(values.category);

  async function submit(button: string) {
    const product = {
      title: values.title,
      city: values.city,
      description: values.description,
      price: Number(values.price),
      stock: Number(values.stock),
      capacity: guests ? Number(values.capacity) : 1,
    };
    let id = editing?.id ?? "";
    const result = { photosSaved: true };
    const saved = await run(async () => {
      if (editing)
        await api("listing", { operation: "update", id, ...product });
      else {
        const { listing } = await api<{ listing: { id: string } }>("listing", {
          operation: "create",
          shopId,
          category: values.category,
          publish: button !== "hidden",
          ...product,
        });
        id = listing.id;
      }
      try {
        await savePhotos(id, editing?.photos ?? [], photos, (key, photo) =>
          setPhotos((current) =>
            current.map((p) => (p.key === key ? photo : p)),
          ),
        );
      } catch (error) {
        result.photosSaved = false;
        return `${values.title} is saved, but not all photos are. ${(error as Error).message}`;
      }
      return editing
        ? `${capital(words.item)} saved.`
        : button === "hidden"
          ? `${values.title} saved. Publish it when it is ready.`
          : `${values.title} published.`;
    });
    if (!saved) return;
    if (!result.photosSaved) {
      // The product exists now, so continue on its own page.
      if (!editing) router.push(`/dashboard/products/${id}`);
      return;
    }
    if (button === "another") {
      // The next product is usually similar, so keep everything but its text and photos.
      setValues((current) => ({ ...current, title: "", description: "" }));
      setPhotos([]);
      document.querySelector<HTMLInputElement>("[name=title]")?.focus();
    } else router.push("/dashboard/products");
  }
  return (
    <>
      <Link className={ui.textLink} href="/dashboard/products">
        ← All {words.items}
      </Link>
      <h1 className={ui.pageTitle}>
        {editing ? "Edit" : "Add"} {words.item === "act" ? "an" : "a"}{" "}
        {words.item}
      </h1>
      <form
        className={ui.formCard}
        onSubmit={(event) => {
          event.preventDefault();
          const button = (event.nativeEvent as SubmitEvent).submitter;
          void submit(button?.getAttribute("value") ?? "publish");
        }}
      >
        <div className={ui.fields}>
          <label className={ui.field}>
            Category
            <select
              className={ui.input}
              disabled={!!editing}
              value={values.category}
              onChange={set("category")}
            >
              {[...businessKinds]
                .sort(
                  (a, b) => Number(b === shop.kind) - Number(a === shop.kind),
                )
                .map((kind) => (
                  <optgroup key={kind} label={businessWords[kind].type}>
                    {kindCategories[kind].map((category) => (
                      <option key={category}>{category}</option>
                    ))}
                  </optgroup>
                ))}
            </select>
          </label>
          <label className={ui.field}>
            Name
            <input
              className={ui.input}
              name="title"
              required
              minLength={3}
              maxLength={120}
              value={values.title}
              onChange={set("title")}
            />
          </label>
          <label className={ui.field}>
            Price in TRY, {priceUnit(values.category)}
            <input
              className={ui.input}
              type="number"
              required
              min={1}
              max={10000000}
              value={values.price}
              onChange={set("price")}
            />
          </label>
          <label className={ui.field}>
            {serviceKind(values.category) === "rental"
              ? "Units you can rent out per day"
              : `How many ${stockUnit(values.category)}`}
            <input
              className={ui.input}
              type="number"
              required
              min={1}
              max={10000}
              value={values.stock}
              onChange={set("stock")}
            />
          </label>
          {guests && (
            <label className={ui.field}>
              Most guests you can host or serve
              <input
                className={ui.input}
                type="number"
                required
                min={1}
                max={10000}
                value={values.capacity}
                onChange={set("capacity")}
              />
            </label>
          )}
          <label className={ui.field}>
            City
            <input
              className={ui.input}
              required
              minLength={2}
              maxLength={100}
              value={values.city}
              onChange={set("city")}
            />
          </label>
          <label className={cn(ui.field, "col-span-full")}>
            Description, at least 20 characters
            <textarea
              className={ui.textarea}
              required
              minLength={20}
              maxLength={2000}
              placeholder={businessWords[categoryKind(values.category)].example}
              value={values.description}
              onChange={set("description")}
            />
          </label>
        </div>
        <PhotoPicker
          photos={photos}
          onChange={setPhotos}
          reading={reading}
          onReading={setReading}
        />
        <p className="my-4">
          {howItWorks[serviceKind(values.category)]}
          {editing &&
            " Changes apply to new requests; past ones keep their price. The category cannot be changed."}
        </p>
        <div className={ui.actions}>
          <button
            className={ui.darkButton}
            value="publish"
            disabled={busy || reading}
          >
            {editing ? "Save" : "Publish"}
          </button>
          {!editing && (
            <>
              <button
                className={ui.outlineButton}
                value="another"
                disabled={busy || reading}
              >
                Publish and add another
              </button>
              <button
                className={ui.outlineButton}
                value="hidden"
                disabled={busy || reading}
              >
                Save hidden
              </button>
            </>
          )}
        </div>
      </form>
    </>
  );
}
