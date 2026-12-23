import { photoUrl } from "@acme/api/weddings/marketplace";

const icons: Record<string, string> = {
  Venues: "⌂",
  Vehicles: "↗",
  Bands: "♫",
  DJs: "♫",
  Musicians: "♪",
  Dancers: "✦",
  Flowers: "❀",
  Catering: "♨",
  Pastry: "♡",
};
/** The cover photo, or a drawing of the category while there is none. */
export default function CategoryArt({
  category,
  label,
  photo,
}: {
  category: string;
  label: string;
  photo?: string | null;
}) {
  if (photo)
    return (
      <div className="wm-listing-art">
        {/* eslint-disable-next-line @next/next/no-img-element -- already resized when uploaded */}
        <img src={photoUrl(photo)} alt="" loading="lazy" />
      </div>
    );
  return (
    <div className="wm-listing-art">
      <span aria-hidden="true">{icons[category] ?? "✧"}</span>
      <small>
        {category} · {label}
      </small>
    </div>
  );
}
