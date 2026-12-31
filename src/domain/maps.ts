export type Place = { lat: number; lng: number; name: string | null };

const HOSTS = /^(www\.)?(google\.[a-z.]+|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl)$/i;

function toUrl(text: string): URL | null {
  try {
    const u = new URL(text.trim());
    return /^https?:$/.test(u.protocol) ? u : null;
  } catch {
    return null;
  }
}

const isMapsPath = (u: URL) => /^(www\.)?google\./i.test(u.hostname) ? u.pathname.startsWith("/maps") : u.hostname.startsWith("maps.") || u.pathname.startsWith("/maps");

const isAppleMaps = (u: URL) => /^maps\.apple\.com$/i.test(u.hostname);

// A Google Maps link of any kind (place, search, coordinates, short link), or an Apple Maps link.
export function isMapsUrl(text: string): boolean {
  const u = toUrl(text);
  return !!u && ((HOSTS.test(u.hostname) && isMapsPath(u)) || isAppleMaps(u));
}

// Short links carry no place data until they are expanded by the resolve-location-link Edge Function.
export function isShortLink(text: string): boolean {
  const u = toUrl(text);
  return !!u && /^(maps\.app\.goo\.gl|goo\.gl)$/i.test(u.hostname);
}

const num = (s: string) => Number(s);
const valid = (lat: number, lng: number) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

// Reads coordinates and a place name straight from a full Maps URL. Null when the URL holds neither.
// Precedence: the pinned place (!3d!4d), then the viewport (@lat,lng), then a ?q= / ?query= coordinate pair.
export function parseMapsUrl(text: string): Place | null {
  const u = toUrl(text);
  if (!u || !isMapsUrl(text)) return null;
  if (isAppleMaps(u)) return parseAppleMapsUrl(u);
  const path = decodeURIComponent(u.pathname);
  const full = decodeURIComponent(u.pathname + u.search);

  const nameMatch = path.match(/\/maps\/place\/([^/]+)/);
  const name = nameMatch ? nameMatch[1].replace(/\+/g, " ").trim() || null : null;

  const pin = full.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  const view = full.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  const q = (u.searchParams.get("q") ?? u.searchParams.get("query") ?? u.searchParams.get("ll") ?? "").match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  const hit = pin ?? view ?? q;
  if (!hit || !valid(num(hit[1]), num(hit[2]))) return null;
  const qText = u.searchParams.get("q") ?? u.searchParams.get("query");
  return { lat: num(hit[1]), lng: num(hit[2]), name: name ?? (qText && !q ? qText : null) };
}

// Apple Maps links carry the pin as ?coordinate=lat,lng (or ?ll=) and the place name as ?name=.
function parseAppleMapsUrl(u: URL): Place | null {
  const c = (u.searchParams.get("coordinate") ?? u.searchParams.get("ll") ?? u.searchParams.get("sll") ?? "").match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!c || !valid(num(c[1]), num(c[2]))) return null;
  return { lat: num(c[1]), lng: num(c[2]), name: u.searchParams.get("name") || u.searchParams.get("q") || null };
}

// Tapping the preview opens the user's maps app on either platform.
export const mapsSearchUrl = (text: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`;
export const mapsOpenUrl = (p: Place) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;

// One directions link through a day's stops, in the order given, for the user's own maps app. A stop is its pin, or else its text; the
// stops it cannot name are skipped. Null with fewer than two. Maps links take at most 10 stops, so a longer day is cut to its first 10.
export const MAX_ROUTE_STOPS = 10;
export function dayRouteUrl(stops: { place: Pick<Place, "lat" | "lng"> | null; text: string | null }[]): string | null {
  const named = stops.map((s) => (s.place ? `${s.place.lat},${s.place.lng}` : s.text?.trim() || "")).filter(Boolean).slice(0, MAX_ROUTE_STOPS);
  if (named.length < 2) return null;
  const q = (v: string) => encodeURIComponent(v);
  const mid = named.slice(1, -1);
  return `https://www.google.com/maps/dir/?api=1&origin=${q(named[0])}&destination=${q(named[named.length - 1])}${mid.length ? `&waypoints=${mid.map(q).join("%7C")}` : ""}`;
}

// A map drawn from OpenStreetMap tiles: the squares of the standard web-map grid. `tilesFor` lists the squares that cover a
// width x height box with the place at its exact centre, each with its address and where to draw it inside the box.
// Tiles are 256-pixel images. One zoom level in is drawn at half the size, so the same ground shows with twice the pixels, which stays sharp on
// phone screens (zoom 17 drawn 128 points wide covers what zoom 16 would at 256).
export const OSM_ZOOM = 17;
export const TILE = 128;   // points on screen per tile

const tileCoords = (lat: number, lng: number, zoom: number) => {
  const n = 2 ** zoom;
  const rad = (lat * Math.PI) / 180;
  return { x: ((lng + 180) / 360) * n, y: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n };
};

export type MapTile = { key: string; uri: string; left: number; top: number };
export function tilesFor(place: Pick<Place, "lat" | "lng">, width: number, height: number, zoom = OSM_ZOOM): MapTile[] {
  const lat = Math.max(-85.0511, Math.min(85.0511, place.lat));
  const n = 2 ** zoom;
  const c = tileCoords(lat, place.lng, zoom);
  const cx = c.x * TILE;
  const cy = c.y * TILE;
  const tiles: MapTile[] = [];
  for (let ty = Math.floor((cy - height / 2) / TILE); ty <= Math.floor((cy + height / 2) / TILE); ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor((cx - width / 2) / TILE); tx <= Math.floor((cx + width / 2) / TILE); tx++) {
      const wrapped = ((tx % n) + n) % n;   // the map repeats around the date line
      tiles.push({ key: `${zoom}/${wrapped}/${ty}@${tx}`, uri: `https://tile.openstreetmap.org/${zoom}/${wrapped}/${ty}.png`, left: tx * TILE - cx + width / 2, top: ty * TILE - cy + height / 2 });
    }
  }
  return tiles;
}

// A day's stops on one map. `fitRoute` gives the zoom and centre that fit every stop inside the box (with `pad` to spare); `pinsAt` places the
// numbered stops for any centre and zoom, so the map can be zoomed and dragged; `shiftCenter` moves the centre by a drag. Same tile grid as `tilesFor`.
export type RoutePin = { n: number; x: number; y: number };
export type View = { zoom: number; center: Pick<Place, "lat" | "lng"> };
export const MIN_ZOOM = 2;
export const MAX_ZOOM = 18;

const clampLat = (lat: number) => Math.max(-85.0511, Math.min(85.0511, lat));
const toPixel = (p: Pick<Place, "lat" | "lng">, zoom: number) => {
  const c = tileCoords(clampLat(p.lat), p.lng, zoom);
  return { x: c.x * TILE, y: c.y * TILE };
};
const fromPixel = (x: number, y: number, zoom: number): Pick<Place, "lat" | "lng"> => {
  const n = 2 ** zoom;
  return { lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y / TILE)) / n))) * 180) / Math.PI, lng: (x / TILE / n) * 360 - 180 };
};

export function pinsAt(points: Pick<Place, "lat" | "lng">[], view: View, width: number, height: number): RoutePin[] {
  const c = toPixel(view.center, view.zoom);
  return points.map((p, i) => { const q = toPixel(p, view.zoom); return { n: i + 1, x: q.x - c.x + width / 2, y: q.y - c.y + height / 2 }; });
}

export function shiftCenter(view: View, dx: number, dy: number): View {
  const c = toPixel(view.center, view.zoom);
  const next = fromPixel(c.x - dx, c.y - dy, view.zoom);
  return { zoom: view.zoom, center: { lat: clampLat(next.lat), lng: ((((next.lng + 180) % 360) + 360) % 360) - 180 } };
}

// A pinch that spreads the fingers to twice their starting distance is one zoom level in; half the distance is one level out.
export const pinchSteps = (scale: number): number => (scale > 0 && Number.isFinite(scale) ? Math.round(Math.log2(scale)) : 0);

export const zoomBy = (view: View, step: number): View => ({ ...view, zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, view.zoom + step)) });

export function fitRoute(points: Pick<Place, "lat" | "lng">[], width: number, height: number, pad = 56): (View & { pins: RoutePin[] }) | null {
  if (points.length === 0 || width <= 0 || height <= 0) return null;
  let zoom = OSM_ZOOM;
  for (; zoom > MIN_ZOOM; zoom--) {
    const px = points.map((p) => toPixel(p, zoom));
    const xs = px.map((q) => q.x), ys = px.map((q) => q.y);
    if (Math.max(...xs) - Math.min(...xs) <= width - 2 * pad && Math.max(...ys) - Math.min(...ys) <= height - 2 * pad) break;
  }
  const px = points.map((p) => toPixel(p, zoom));
  const cx = (Math.max(...px.map((q) => q.x)) + Math.min(...px.map((q) => q.x))) / 2;
  const cy = (Math.max(...px.map((q) => q.y)) + Math.min(...px.map((q) => q.y))) / 2;
  const view = { zoom, center: fromPixel(cx, cy, zoom) };
  return { ...view, pins: pinsAt(points, view, width, height) };
}

// Which plan the trip map points at as the list scrolls: the last pinned one whose card has passed the reading line. None at the very top,
// so the map shows every day; at the very end it is the last plan, which may never reach the line.
export function stopInView(cards: { id: string; y: number }[], line: number, atTop: boolean, atEnd: boolean): string | null {
  if (atTop) return null;
  const inOrder = [...cards].sort((a, b) => a.y - b.y);
  return (atEnd ? inOrder : inOrder.filter((c) => c.y <= line)).pop()?.id ?? null;
}

// The view a fraction `t` (0 to 1) of the way from one map view to another, eased at both ends. A long hop pulls back on the way, so the
// ground between the two stays in sight instead of rushing past.
export function glideView(from: View, to: View, t: number, width: number): View {
  if (t >= 1) return to;
  const e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
  const low = Math.min(from.zoom, to.zoom);
  const a = toPixel(from.center, low), b = toPixel(to.center, low);
  const pull = Math.max(0, Math.log2(Math.hypot(b.x - a.x, b.y - a.y) / width)) || 0;
  const zoom = from.zoom + (to.zoom - from.zoom) * e - pull * Math.sin(Math.PI * e);
  const c = fromPixel(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e, low);
  return { zoom: Math.max(MIN_ZOOM, zoom), center: c };
}
