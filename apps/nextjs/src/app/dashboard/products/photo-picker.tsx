"use client";

import { useState } from "react";

import { maxPhotos } from "@acme/api/weddings/marketplace";

import type { Photo } from "../_lib/photos";
import { photoSource, readPhotoFile } from "../_lib/photos";

export default function PhotoPicker({
  photos,
  onChange,
  reading,
  onReading,
}: {
  photos: Photo[];
  onChange: (update: (current: Photo[]) => Photo[]) => void;
  reading: boolean;
  onReading: (reading: boolean) => void;
}) {
  const [status, setStatus] = useState("");
  const room = maxPhotos - photos.length;

  async function choose(files: File[]) {
    onReading(true);
    const problems =
      files.length > room ? [`Only ${maxPhotos} photos fit.`] : [];
    // One at a time: full-size camera photos need a lot of memory.
    for (const file of files.slice(0, room))
      try {
        const photo = await readPhotoFile(file);
        onChange((current) => [...current, photo]);
      } catch (error) {
        problems.push((error as Error).message);
      }
    setStatus(problems.join(" "));
    onReading(false);
  }
  return (
    <fieldset className="wd-photos">
      <legend>Photos</legend>
      {photos.length > 0 && (
        <ul>
          {photos.map((photo, index) => (
            <li key={photo.key}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a local preview or an already resized photo */}
              <img src={photoSource(photo)} alt={`Photo ${index + 1}`} />
              <div>
                {index === 0 ? (
                  <span>Cover</span>
                ) : (
                  <button
                    className="w-link"
                    type="button"
                    aria-label={`Make photo ${index + 1} the cover`}
                    onClick={() =>
                      onChange((current) => [
                        photo,
                        ...current.filter((p) => p.key !== photo.key),
                      ])
                    }
                  >
                    Make cover
                  </button>
                )}
                <button
                  className="w-link"
                  type="button"
                  aria-label={`Remove photo ${index + 1}`}
                  onClick={() =>
                    onChange((current) =>
                      current.filter((p) => p.key !== photo.key),
                    )
                  }
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {room > 0 && (
        <label>
          {reading
            ? "Preparing photos…"
            : `Add up to ${room} photo${room === 1 ? "" : "s"}. The first one is the cover.`}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={reading}
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              // Lets the same file be chosen again after removing it.
              event.target.value = "";
              void choose(files);
            }}
          />
        </label>
      )}
      {status && <p role="alert">{status}</p>}
    </fieldset>
  );
}
