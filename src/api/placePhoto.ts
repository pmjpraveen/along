import { pickPhoto } from "../domain/placePhoto";

// A photo for a place, from Wikipedia: its best-matching articles' lead photos. Free, no key. Null when there is none or it is offline;
// a trip never needs one.
export async function findPlacePhoto(place: string, signal?: AbortSignal, size = 1280): Promise<string | null> {
  try {
    const q = encodeURIComponent(place.replace(/,/g, " ").replace(/\s+/g, " ").trim());
    const url = `https://en.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${q}&gsrlimit=5&prop=pageimages&piprop=thumbnail&pithumbsize=${size}`;
    const res = await fetch(url, { signal, headers: { Accept: "application/json", "User-Agent": "along-trip-app/1.0 (along.app)" } });
    if (!res.ok) return null;
    const data = (await res.json()) as { query?: { pages?: Record<string, Parameters<typeof pickPhoto>[0][number]> } };
    return pickPhoto(Object.values(data.query?.pages ?? {}));
  } catch {
    return null;
  }
}
