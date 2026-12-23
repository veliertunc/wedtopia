"use client";

import { useState } from "react";

import { photoUrl } from "@acme/api/weddings/marketplace";

/** One large photo with the others below it to choose from. */
export default function PhotoGallery({
  photos,
  title,
}: {
  photos: string[];
  title: string;
}) {
  const [chosen, setChosen] = useState(0);
  const current = photos[chosen] ?? photos[0];
  if (!current) return null;
  return (
    <div className="max-w-[720px] min-w-0">
      {/* eslint-disable-next-line @next/next/no-img-element -- already resized when uploaded */}
      <img
        className="shadow-card aspect-[4/3] w-full rounded-[8px] object-cover"
        src={photoUrl(current)}
        alt={title}
      />
      {photos.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {photos.map((photo, index) => (
            <button
              className="aria-pressed:border-ink shadow-field h-[54px] w-[72px] overflow-hidden rounded-[6px] border-2 border-transparent"
              key={photo}
              type="button"
              aria-label={`Photo ${index + 1} of ${photos.length}`}
              aria-pressed={photo === current}
              onClick={() => setChosen(index)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- already resized when uploaded */}
              <img
                className="size-full object-cover"
                src={photoUrl(photo)}
                alt=""
                loading="lazy"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
