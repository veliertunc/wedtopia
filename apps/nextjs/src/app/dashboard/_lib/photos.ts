import type { LiveRental } from "@acme/api/weddings/marketplace";
import { maxPhotoBytes, photoUrl } from "@acme/api/weddings/marketplace";

import { api } from "../../weddings/api";

/** A photo in the product form, uploaded when the form is saved. */
export type Photo =
  | { kind: "saved"; key: string }
  | { kind: "copy"; key: string }
  | { kind: "new"; key: string; data: string };

export const photoSource = (photo: Photo) =>
  photo.kind === "new"
    ? `data:image/jpeg;base64,${photo.data}`
    : photoUrl(photo.key);

/** Shrinks a photo. Redrawing it also removes camera data such as location. */
export async function readPhotoFile(file: File): Promise<Photo> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`${file.name} is not a photo this browser can open.`);
  }
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot prepare photos.");
    for (const edge of [1600, 1200, 800]) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      // JPEG has no transparency, which would otherwise turn black.
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.82).split(",")[1] ?? "";
      if (data && (data.length * 3) / 4 <= maxPhotoBytes)
        return { kind: "new", key: crypto.randomUUID(), data };
    }
  } finally {
    bitmap.close();
  }
  throw new Error(`${file.name} is too large.`);
}

/** Makes the product's photos match the form. `onSaved` reports each upload. */
export async function savePhotos(
  listingId: string,
  before: LiveRental["photos"],
  photos: Photo[],
  onSaved: (key: string, saved: Photo) => void,
) {
  const arrange = (ids: string[]) =>
    api("photo-order", { listingId, photos: ids });
  // Remove first, so replacing photos on a full product stays within the limit.
  const kept = photos.filter((p) => p.kind === "saved").map((p) => p.key);
  if (kept.join() !== before.join()) await arrange(kept);
  const ids: string[] = [];
  for (const photo of photos) {
    if (photo.kind === "saved") {
      ids.push(photo.key);
      continue;
    }
    const result = await api<{ photo: { id: string } }>("photo-add", {
      listingId,
      ...(photo.kind === "new" ? { data: photo.data } : { copyOf: photo.key }),
    });
    ids.push(result.photo.id);
    onSaved(photo.key, { kind: "saved", key: result.photo.id });
  }
  // New photos were added at the end; move them if they belong elsewhere.
  const added = ids.filter((id) => !kept.includes(id));
  if ([...kept, ...added].join() !== ids.join()) await arrange(ids);
}
