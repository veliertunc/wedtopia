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
    <div className="ws-gallery">
      {/* eslint-disable-next-line @next/next/no-img-element -- already resized when uploaded */}
      <img src={photoUrl(current)} alt={title} />
      {photos.length > 1 && (
        <div className="ws-thumbs">
          {photos.map((photo, index) => (
            <button
              key={photo}
              type="button"
              aria-label={`Photo ${index + 1} of ${photos.length}`}
              aria-pressed={photo === current}
              onClick={() => setChosen(index)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- already resized when uploaded */}
              <img src={photoUrl(photo)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
