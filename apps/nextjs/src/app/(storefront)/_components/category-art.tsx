import { photoUrl } from "@acme/api/weddings/marketplace";
import { cn } from "@acme/ui";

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
  className,
}: {
  category: string;
  label: string;
  photo?: string | null;
  className?: string;
}) {
  const frame = cn(
    "flex h-[200px] flex-col items-center justify-center gap-1 bg-linear-135/srgb from-[#e6ebdb] to-[#c8d3b8] text-[#627855]",
    className,
  );
  if (photo)
    return (
      <div className={frame}>
        {/* eslint-disable-next-line @next/next/no-img-element -- already resized when uploaded */}
        <img
          className="size-full object-cover"
          src={photoUrl(photo)}
          alt=""
          loading="lazy"
        />
      </div>
    );
  return (
    <div className={frame}>
      <span className="font-display text-[60px]/none" aria-hidden="true">
        {icons[category] ?? "✧"}
      </span>
      <small className="text-[12px] tracking-[1px]">
        {category} · {label}
      </small>
    </div>
  );
}
