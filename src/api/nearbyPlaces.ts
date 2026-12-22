import { Nearby, toNearby } from "../domain/nearbyPlaces";
import { searchPlaces } from "./placeSearch";

// Places to visit near a destination. The destination is found on OpenStreetMap (the same search as the place field), then Wikipedia's
// articles within 10 km of it are listed with a photo and a short description. Both are free public services, behind this one function.
export type NearbyResult = { ok: true; places: Nearby[] } | { ok: false; message: string };

const RADIUS_M = 10_000;   // the most Wikipedia's search allows
const OFFLINE = "You're offline. Check your connection and try again.";

export async function loadNearby(destination: string, signal?: AbortSignal): Promise<NearbyResult> {
  try {
    const found = await searchPlaces(destination, signal);
    if (!found.ok) return { ok: false, message: found.message };
    const centre = found.places[0];
    if (!centre) return { ok: false, message: `We couldn't find ${destination} on the map.` };
    const url = "https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&generator=geosearch"
      + `&ggscoord=${centre.lat}%7C${centre.lng}&ggsradius=${RADIUS_M}&ggslimit=20`
      + "&prop=extracts%7Cpageimages%7Ccoordinates&exintro=1&explaintext=1&exsentences=2&exlimit=max&piprop=thumbnail&pithumbsize=480&colimit=max";
    const res = await fetch(url, { signal, headers: { Accept: "application/json", "User-Agent": "along-trip-app/1.0 (along.app)" } });
    if (!res.ok) return { ok: false, message: "Couldn't load places. Try again." };
    const data = (await res.json()) as { query?: { pages?: Record<string, Parameters<typeof toNearby>[0][number]> } };
    return { ok: true, places: toNearby(Object.values(data.query?.pages ?? {}), centre) };
  } catch (e) {
    if ((e as { name?: string }).name === "AbortError") return { ok: true, places: [] };
    return { ok: false, message: OFFLINE };
  }
}
