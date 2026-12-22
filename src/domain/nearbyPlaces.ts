// Places to visit near a destination, from Wikipedia's articles about places nearby.
export type Nearby = { id: string; title: string; summary: string; photo: string | null; lat: number; lng: number; km: number; url: string };

type Page = { pageid: number; title: string; extract?: string; thumbnail?: { source: string }; coordinates?: { lat: number; lon: number }[] };
type Point = { lat: number; lng: number };

// Straight-line distance in kilometres (haversine).
export function distanceKm(a: Point, b: Point): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const SUMMARY_MAX = 240;

// Places with a photo come first (they are the sights; the ones without are mostly villages), then the nearest first. An article with no coordinates or no text is dropped; the text is cut to a short summary and a place is listed once.
export function toNearby(pages: Page[], centre: Point, limit = 20): Nearby[] {
  const seen = new Set<number>();
  return pages
    .map((p): Nearby | null => {
      const c = p.coordinates?.[0];
      const text = p.extract?.replace(/\s+/g, " ").trim();
      if (!c || !text || seen.has(p.pageid)) return null;
      seen.add(p.pageid);
      const summary = text.length > SUMMARY_MAX ? `${text.slice(0, SUMMARY_MAX).replace(/\s+\S*$/, "")}…` : text;
      const at = { lat: c.lat, lng: c.lon };
      return { id: String(p.pageid), title: p.title, summary, photo: p.thumbnail?.source ?? null, lat: at.lat, lng: at.lng, km: Math.round(distanceKm(centre, at) * 10) / 10, url: `https://en.wikipedia.org/?curid=${p.pageid}` };
    })
    .filter((p): p is Nearby => !!p)
    .sort((a, b) => Number(!!b.photo) - Number(!!a.photo) || a.km - b.km)
    .slice(0, limit);
}
