import { findPlacePhoto } from "./placePhoto";
import { supabase } from "./supabase";

export type TripPhoto = { url: string; credit: string; link: string | null; download?: string };

// A cover for a trip's place: from Unsplash, else from Wikipedia. Null when neither has one; a trip never needs one.
export async function findTripPhoto(place: string, signal?: AbortSignal): Promise<TripPhoto | null> {
  try {
    const { data, error } = await supabase.functions.invoke("trip-photo", { body: { place } });
    const p = error ? null : (data as { photo?: { url: string; photographer: string; link: string; download: string } | null })?.photo;
    if (p) return { url: p.url, credit: `by ${p.photographer} on Unsplash`, link: p.link, download: p.download };
  } catch { /* fall back */ }
  if (signal?.aborted) return null;
  const url = await findPlacePhoto(place, signal);
  return url ? { url, credit: "from Wikipedia", link: null } : null;
}
