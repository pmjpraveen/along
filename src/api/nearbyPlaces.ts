import { districtTitles, interleave, Kind, Nearby, parseListings, pickCommons, toNearby, withWikipediaPhotos } from "../domain/nearbyPlaces";
import { searchPlaces } from "./placeSearch";

// Places to visit and places to eat for a destination, from its Wikivoyage travel guide (free, no key). The guide is found by the destination's name;
// the destination's spot on OpenStreetMap (the same search as the place field) is only used to say how far each place is.
export type NearbyResult = { ok: true; places: Nearby[]; guide: string | null } | { ok: false; message: string };

const OFFLINE = "You're offline. Check your connection and try again.";
const API = "https://en.wikivoyage.org/w/api.php";
const HEADERS = { Accept: "application/json", "User-Agent": "along-trip-app/1.0 (along.app)" };

type Pages = { query?: { pages?: Record<string, { title: string; missing?: string; revisions?: { slots?: { main?: { "*"?: string } } }[] }> } };

const guideText = (data: Pages) => Object.values(data.query?.pages ?? {}).find((p) => p.revisions?.[0] && p.missing === undefined);
const read = (title: string, signal?: AbortSignal) =>
  fetch(`${API}?action=query&format=json&redirects=1&prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(title)}`, { signal, headers: HEADERS });

const DISTRICTS_MAX = 12;   // the first ones a city's guide names are its central, most visited ones

// The listings of a big city's district guides, one from each in turn. Any failure leaves only what the city's own page lists.
async function districtListings(titles: string[], kind: Kind, signal?: AbortSignal) {
  if (titles.length === 0) return [];
  try {
    const res = await read(titles.slice(0, DISTRICTS_MAX).join("|"), signal);
    if (!res.ok) return [];
    const pages = Object.values(((await res.json()) as Pages).query?.pages ?? {});
    pages.sort((a, b) => titles.indexOf(a.title) - titles.indexOf(b.title));   // Wikivoyage answers in its own order
    return interleave(pages.map((p) => parseListings(p.revisions?.[0]?.slots?.main?.["*"] ?? "").filter((l) => (l.type === "eat") === (kind === "eat"))));
  } catch {
    return [];
  }
}

// Photos for places to visit: first the Wikipedia article of the same name (if it is about somewhere nearby), then a Wikimedia Commons photo whose file name mentions the place (searched
// for by name, else taken within 1 km). Restaurants get none. Any failure just leaves the place without a photo.
async function withPhotos(places: Nearby[], guide: string, centre: { lat: number; lng: number } | null, signal?: AbortSignal): Promise<Nearby[]> {
  let out = places;
  try {
    const titles = places.map((p) => p.title).slice(0, 50);
    const res = await fetch(`https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages%7Ccoordinates&piprop=thumbnail&pithumbsize=480&colimit=max&titles=${encodeURIComponent(titles.join("|"))}`, { signal, headers: HEADERS });
    if (res.ok) {
      const q = ((await res.json()) as { query?: { pages?: Record<string, never>; normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[] } }).query;
      const rename = (title: string) => {
        let x = title;
        for (const n of q?.normalized ?? []) if (n.from === x) x = n.to;
        for (const r of q?.redirects ?? []) if (r.from === x) x = r.to;
        return x;
      };
      out = withWikipediaPhotos(places, Object.values(q?.pages ?? {}), Object.fromEntries(titles.map((x) => [x, rename(x)])), centre);
    }
  } catch { /* no Wikipedia photos */ }
  const lacking = out.filter((p) => !p.photo).slice(0, 20);
  const found = new Map<string, string>();
  const commons = async (params: string, name: string) => {
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?action=query&format=json&${params}&prop=imageinfo&iiprop=url%7Cmime&iiurlwidth=480`, { signal, headers: HEADERS });
    if (!res.ok) return null;
    return pickCommons(Object.values(((await res.json()) as { query?: { pages?: Record<string, never> } }).query?.pages ?? {}), name);
  };
  await Promise.all(lacking.map(async (p) => {
    try {
      // First a file searched for by the place's name and the guide's (a file name that has the name in it), then one taken within 1 km.
      const url = (await commons(`generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch=${encodeURIComponent(`${p.title} ${guide}`)}`, p.title))
        ?? (p.lat !== null && p.lng !== null ? await commons(`generator=geosearch&ggscoord=${p.lat}%7C${p.lng}&ggsradius=1000&ggsnamespace=6&ggslimit=30`, p.title) : null);
      if (url) found.set(p.id, url);
    } catch { /* no Commons photo */ }
  }));
  return out.map((p) => (found.has(p.id) ? { ...p, photo: found.get(p.id)! } : p));
}

export async function loadNearby(destination: string, kind: Kind, signal?: AbortSignal): Promise<NearbyResult> {
  try {
    const name = destination.split(",")[0].trim();
    const centre = searchPlaces(destination, signal).then((f) => (f.ok && f.places[0] ? { lat: f.places[0].lat, lng: f.places[0].lng } : null), () => null);
    let res = await read(name, signal);
    if (!res.ok) return { ok: false, message: "Couldn't load places. Try again." };
    let page = guideText((await res.json()) as Pages);
    if (!page) {
      // No guide with exactly that name: take the best match from a search.
      const found = await fetch(`${API}?action=query&format=json&list=search&srlimit=1&srsearch=${encodeURIComponent(name)}`, { signal, headers: HEADERS });
      const hit = ((await found.json()) as { query?: { search?: { title: string }[] } }).query?.search?.[0]?.title;
      if (!hit) return { ok: true, places: [], guide: null };
      res = await read(hit, signal);
      if (!res.ok) return { ok: false, message: "Couldn't load places. Try again." };
      page = guideText((await res.json()) as Pages);
    }
    if (!page) return { ok: true, places: [], guide: null };
    const text = page.revisions?.[0]?.slots?.main?.["*"] ?? "";
    const at = await centre;
    const places = toNearby([...parseListings(text), ...(await districtListings(districtTitles(text, page.title), kind, signal))], page.title, at, kind);
    return { ok: true, places: kind === "see" ? await withPhotos(places, page.title, at, signal) : places, guide: page.title };
  } catch (e) {
    if ((e as { name?: string }).name === "AbortError") return { ok: true, places: [], guide: null };
    return { ok: false, message: OFFLINE };
  }
}
