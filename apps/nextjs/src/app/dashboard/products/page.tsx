"use client";

import { useState } from "react";
import Link from "next/link";

import { money } from "@acme/api/weddings/domain";
import { photoUrl, priceUnit } from "@acme/api/weddings/marketplace";

import { capital } from "../_lib/business";
import { useShop } from "../_lib/shop-data";

const views = ["All", "Published", "Hidden"] as const;
export default function ProductsPage() {
  const { data, busy, save, words } = useShop();
  const [search, setSearch] = useState("");
  const [view, setView] = useState<(typeof views)[number]>("All");
  const [selected, setSelected] = useState<string[]>([]);
  const [deleting, setDeleting] = useState("");
  const text = search.trim().toLocaleLowerCase();
  const products = data.listings.filter(
    (l) =>
      (view === "All" || l.published === (view === "Published")) &&
      `${l.title} ${l.category}`.toLocaleLowerCase().includes(text),
  );
  // Act only on ticked products that are on screen.
  const ticked = products.filter((l) => selected.includes(l.id));
  const setPublished = async (ids: string[], publish: boolean) => {
    const saved = await save(
      "listing",
      { operation: publish ? "publish" : "archive", ids },
      `${ids.length === 1 ? capital(words.item) : `${ids.length} ${words.items}`} ${publish ? "published" : "hidden"}.`,
    );
    if (saved) setSelected([]);
  };
  return (
    <>
      <h1>{capital(words.items)}</h1>
      <div className="w-modal-actions">
        <Link className="w-button w-dark" href="/dashboard/products/new">
          Add {words.item === "act" ? "an" : "a"} {words.item}
        </Link>
      </div>
      {!data.listings.length ? (
        <div className="w-empty">
          <h2>No {words.items} yet.</h2>
          <p>Add your first one so couples can find and book you.</p>
        </div>
      ) : (
        <>
          <div className="wm-search ws-two">
            <label>
              Search
              <input
                type="search"
                placeholder="Name or category"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label>
              Show
              <select
                value={view}
                onChange={(e) =>
                  setView(e.target.value as (typeof views)[number])
                }
              >
                {views.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="wd-bulk">
            <label>
              <input
                type="checkbox"
                checked={
                  products.length > 0 && ticked.length === products.length
                }
                onChange={(e) =>
                  setSelected(e.target.checked ? products.map((l) => l.id) : [])
                }
              />
              {ticked.length ? `${ticked.length} selected` : "Select all"}
            </label>
            {[true, false].map((publish) => (
              <button
                key={String(publish)}
                className="w-link"
                disabled={busy || !ticked.length || ticked.length > 100}
                onClick={() =>
                  void setPublished(
                    ticked.map((l) => l.id),
                    publish,
                  )
                }
              >
                {publish ? "Publish selected" : "Hide selected"}
              </button>
            ))}
          </div>
          {!products.length && <p>No {words.items} match.</p>}
          <ul className="wd-products">
            {products.map((product) => (
              <li key={product.id}>
                <input
                  type="checkbox"
                  aria-label={`Select ${product.title}`}
                  checked={selected.includes(product.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, product.id]
                        : selected.filter((id) => id !== product.id),
                    )
                  }
                />
                {product.photos[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- already resized when uploaded
                  <img
                    className="wd-thumb"
                    src={photoUrl(product.photos[0])}
                    alt=""
                    loading="lazy"
                  />
                ) : (
                  <Link
                    className="wd-thumb"
                    href={`/dashboard/products/${product.id}`}
                    aria-label={`Add photos to ${product.title}`}
                  >
                    Add photo
                  </Link>
                )}
                <div className="wd-product">
                  <h2>
                    <Link href={`/dashboard/products/${product.id}`}>
                      {product.title}
                    </Link>
                  </h2>
                  <p>
                    {product.category} · {money(product.price)}{" "}
                    {priceUnit(product.category)} · {product.stock} available
                    per day
                  </p>
                </div>
                <span
                  className={`wd-badge ${product.published ? "" : "wd-off"}`}
                >
                  {product.published ? "Published" : "Hidden"}
                </span>
                <div className="wd-actions">
                  <button
                    className="w-link"
                    disabled={busy}
                    aria-label={`${product.published ? "Hide" : "Publish"} ${product.title}`}
                    onClick={() =>
                      void setPublished([product.id], !product.published)
                    }
                  >
                    {product.published ? "Hide" : "Publish"}
                  </button>
                  <Link
                    className="w-link"
                    aria-label={`Duplicate ${product.title}`}
                    href={`/dashboard/products/new?copy=${product.id}`}
                  >
                    Duplicate
                  </Link>
                  <button
                    className="w-link"
                    disabled={busy}
                    aria-label={
                      deleting === product.id
                        ? `Really delete ${product.title}`
                        : `Delete ${product.title}`
                    }
                    onBlur={() => setDeleting("")}
                    onClick={() => {
                      if (deleting !== product.id)
                        return setDeleting(product.id);
                      setDeleting("");
                      void save(
                        "listing",
                        { operation: "delete", id: product.id },
                        `${capital(words.item)} deleted.`,
                      );
                    }}
                  >
                    {deleting === product.id ? "Really delete?" : "Delete"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
