"use client";

import { useState } from "react";
import Link from "next/link";

import { money } from "@acme/api/weddings/domain";
import { photoUrl, priceUnit } from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

import * as ui from "~/app/_components/ui";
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
      <h1 className={ui.pageTitle}>{capital(words.items)}</h1>
      <div className={ui.actions}>
        <Link className={ui.darkButton} href="/dashboard/products/new">
          Add {words.item === "act" ? "an" : "a"} {words.item}
        </Link>
      </div>
      {!data.listings.length ? (
        <div className={ui.empty}>
          <h2 className={ui.title}>No {words.items} yet.</h2>
          <p className="m-[15px]">
            Add your first one so couples can find and book you.
          </p>
        </div>
      ) : (
        <>
          <div className={ui.shortSearch}>
            <label className={ui.searchField}>
              Search
              <input
                className={ui.searchInput}
                type="search"
                placeholder="Name or category"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label className={ui.searchField}>
              Show
              <select
                className={ui.searchInput}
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
          <div className="border-line flex flex-wrap items-center gap-x-[25px] gap-y-2 border-b pb-3">
            <label className="flex min-w-[130px] items-center gap-[15px]">
              <input
                className="accent-forest size-[18px] shrink-0"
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
                className={ui.textLink}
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
          <ul>
            {products.map((product) => (
              <li
                className="border-line flex items-center gap-[15px] border-b py-[18px] max-[900px]:flex-wrap"
                key={product.id}
              >
                <input
                  className="accent-forest size-[18px] shrink-0"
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
                    className="shadow-field h-[63px] w-[84px] shrink-0 rounded-[6px] object-cover"
                    src={photoUrl(product.photos[0])}
                    alt=""
                    loading="lazy"
                  />
                ) : (
                  <Link
                    className="border-leaf text-soft flex h-[63px] w-[84px] shrink-0 items-center justify-center rounded-[6px] border border-dashed text-[12px]"
                    href={`/dashboard/products/${product.id}`}
                    aria-label={`Add photos to ${product.title}`}
                  >
                    Add photo
                  </Link>
                )}
                <div className="min-w-0 flex-1 max-[900px]:basis-[calc(100%-140px)]">
                  <h2
                    className={cn(ui.title, "text-[20px]/[1.25] wrap-anywhere")}
                  >
                    <Link href={`/dashboard/products/${product.id}`}>
                      {product.title}
                    </Link>
                  </h2>
                  <p className="text-soft mt-[5px]">
                    {product.category} · {money(product.price)}{" "}
                    {priceUnit(product.category)} · {product.stock} available
                    per day
                  </p>
                </div>
                <span
                  className={`rounded-[4px] px-2.5 py-1 text-[12px] max-[900px]:ml-[33px] ${product.published ? "bg-[#e1e9d5] text-[#3c5230]" : "bg-[#eeece4] text-[#6b675a]"}`}
                >
                  {product.published ? "Published" : "Hidden"}
                </span>
                <div className="flex gap-[18px]">
                  <button
                    className={ui.textLink}
                    disabled={busy}
                    aria-label={`${product.published ? "Hide" : "Publish"} ${product.title}`}
                    onClick={() =>
                      void setPublished([product.id], !product.published)
                    }
                  >
                    {product.published ? "Hide" : "Publish"}
                  </button>
                  <Link
                    className={ui.textLink}
                    aria-label={`Duplicate ${product.title}`}
                    href={`/dashboard/products/new?copy=${product.id}`}
                  >
                    Duplicate
                  </Link>
                  <button
                    className={ui.textLink}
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
