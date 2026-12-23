const icons: Record<string, string> = {
  Venues: "⌂",
  Vehicles: "↗",
  Flowers: "❀",
  Catering: "♨",
  Pastry: "♡",
};
export default function CategoryArt({
  category,
  label,
}: {
  category: string;
  label: string;
}) {
  return (
    <div className="wm-listing-art">
      <span aria-hidden="true">{icons[category] ?? "✧"}</span>
      <small>
        {category} · {label}
      </small>
    </div>
  );
}
