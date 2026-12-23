import Link from "next/link";

import type {
  SupplierAdvice,
  SupplierMatch,
} from "@acme/api/weddings/marketplace";
import { money } from "@acme/api/weddings/domain";
import { priceUnit } from "@acme/api/weddings/marketplace";

import * as ui from "~/app/_components/ui";
import CategoryArt from "../(storefront)/_components/category-art";
import { offerPath } from "../(storefront)/_lib/sections";

/** The suppliers the assistant found, with everything but the reason read from their listings. */
export default function SupplierSuggestions({
  search,
  suggestions,
  missing,
}: Pick<SupplierAdvice, "search" | "suggestions" | "missing">) {
  const query = new URLSearchParams({
    ceremonyDate: search.day,
    guests: String(search.guests),
  }).toString();
  // Offers open in a new tab, so the conversation stays here.
  const link = (offer: SupplierMatch) => ({
    href: `${offerPath(offer)}?${query}`,
    target: "_blank",
  });
  return (
    <div className="mt-3 text-[13px]">
      <p className="text-soft text-[12px]">
        {search.city} · {search.day} · {search.guests} guests · up to{" "}
        {money(search.budget)}
      </p>
      <ul className="mt-2.5 grid gap-2.5">
        {suggestions.map(({ category, best, reason, others }) => (
          <li
            className="border-frame bg-cream shadow-card flex gap-3.5 rounded-[8px] border p-3 max-[550px]:flex-col"
            key={category}
          >
            <CategoryArt
              category={category}
              label={best.city}
              photo={best.photo}
              className="h-[110px] w-[130px] shrink-0 overflow-hidden rounded-[6px] max-[550px]:w-full"
            />
            <div className="min-w-0 flex-1">
              <p className="text-moss text-[11px]">{category}</p>
              <h3 className="font-display text-[19px]/[1.25] wrap-anywhere">
                {best.title}
              </h3>
              <p className="text-soft">
                {best.businessName} · {money(best.price)}{" "}
                {priceUnit(best.category)}
                {best.estimate !== best.price &&
                  ` · about ${money(best.estimate)} in total`}
              </p>
              {reason && <p className="mt-1.5 wrap-anywhere">{reason}</p>}
              <Link className={ui.textLink} {...link(best)}>
                <span className="underline">See this offer</span>
              </Link>
              {others.length > 0 && (
                <p className="text-soft text-[12px]">
                  Also free:{" "}
                  {others.map((offer, i) => (
                    <span key={offer.id}>
                      {i > 0 && ", "}
                      <Link className="text-ink underline" {...link(offer)}>
                        {offer.title}
                      </Link>
                    </span>
                  ))}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {missing.length > 0 && suggestions.length > 0 && (
        <p className="text-soft mt-2.5">
          Nothing suitable yet for: {missing.join(", ")}.
        </p>
      )}
    </div>
  );
}
