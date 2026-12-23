"use client";

import { useState } from "react";

import { maxPhotos } from "@acme/api/weddings/marketplace";

import type { Photo } from "../_lib/photos";
import * as ui from "~/app/_components/ui";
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
    <fieldset className="text-label mt-5 min-w-0">
      <legend>Photos</legend>
      {photos.length > 0 && (
        <ul className="mt-2.5 mb-[15px] grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-[15px]">
          {photos.map((photo, index) => (
            <li key={photo.key}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a local preview or an already resized photo */}
              <img
                className="aspect-[4/3] w-full rounded-[6px] object-cover"
                src={photoSource(photo)}
                alt={`Photo ${index + 1}`}
              />
              <div className="text-ink flex items-center justify-between">
                {index === 0 ? (
                  <span>Cover</span>
                ) : (
                  <button
                    className={ui.textLink}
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
                  className={ui.textLink}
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
        <label className="mt-2 flex flex-col gap-2.5">
          {reading
            ? "Preparing photos…"
            : `Add up to ${room} photo${room === 1 ? "" : "s"}. The first one is the cover.`}
          <input
            className="file:border-leaf file:text-ink file:mr-[15px] file:cursor-pointer file:rounded-[5px] file:border file:border-solid file:bg-transparent file:px-[18px] file:py-[11px]"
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
      {status && (
        <p className="text-alert" role="alert">
          {status}
        </p>
      )}
    </fieldset>
  );
}
