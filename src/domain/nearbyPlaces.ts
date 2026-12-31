// Places to visit and places to eat for a destination, from its Wikivoyage travel guide: the "See" and "Do" listings are the places to visit, the
// "Eat" listings the restaurants. Each has a name, usually a position, and a short description written by travellers.
export type Kind = "see" | "eat";
export type Nearby = { id: string; kind: Kind; title: string; label: string; summary: string; photo: string | null; lat: number | null; lng: number | null; km: number | null; url: string; source: string };

type Point = { lat: number; lng: number };
type Listing = { type: "see" | "do" | "eat"; fields: Record<string, string> };

// Straight-line distance in kilometres (haversine).
export function distanceKm(a: Point, b: Point): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Splits "a=1 | b={{x|y}} | c=[[p|q]]" at the top-level bars only.
function splitTop(body: string): string[] {
  const parts: string[] = [];
  let depth = 0, from = 0;
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2);
    if (two === "{{" || two === "[[") { depth++; i++; }
    else if (two === "}}" || two === "]]") { depth--; i++; }
    else if (body[i] === "|" && depth === 0) { parts.push(body.slice(from, i)); from = i + 1; }
  }
  parts.push(body.slice(from));
  return parts;
}

// What a section of the guide is for, by its top-level heading: "See" and "Do" (and "See and do") are places to visit, "Eat" is restaurants. Anything else
// (Sleep, Buy, Get in with its stations, Drink) is left out.
const sectionType = (heading: string): Listing["type"] | null => {
  const h = heading.toLowerCase();
  return h === "eat" ? "eat" : /^(see|do)\b/.test(h) || /^(see|do)( |&|and)/.test(h) ? (h.startsWith("do") ? "do" : "see") : null;
};

// The listings in the See, Do and Eat sections of a guide's wikitext, in the order the guide gives them. Guides name their listing template differently
// (see, do, go, eat, listing, marker), so the section decides what a listing is.
export function parseListings(wikitext: string): Listing[] {
  const heads = [...wikitext.matchAll(/^(={2,})\s*(.+?)\s*\1\s*$/gm)].map((m) => ({ at: m.index ?? 0, top: m[1].length === 2, name: m[2] }));
  const typeAt = (pos: number) => {
    let top: string | null = null;
    for (const h of heads) { if (h.at > pos) break; if (h.top) top = h.name; }
    return top === null ? null : sectionType(top);
  };
  const out: Listing[] = [];
  const open = /\{\{\s*(?:see|do|go|eat|listing|marker)\s*\|/gi;
  let m: RegExpExecArray | null;
  while ((m = open.exec(wikitext))) {
    const start = m.index;
    let depth = 1, i = open.lastIndex;
    while (i < wikitext.length && depth > 0) {
      const two = wikitext.slice(i, i + 2);
      if (two === "{{") { depth++; i += 2; } else if (two === "}}") { depth--; i += 2; } else i++;
    }
    const type = typeAt(start);
    if (type) {
      const fields: Record<string, string> = {};
      for (const part of splitTop(wikitext.slice(open.lastIndex, i - 2))) {
        const eq = part.indexOf("=");
        if (eq > 0) fields[part.slice(0, eq).trim().toLowerCase()] = part.slice(eq + 1).trim();
      }
      out.push({ type, fields });
    }
    open.lastIndex = i;
  }
  return out;
}

// The district guides a big city's guide points to ("Kyoto/Central"), each once, in the order it first names them. Such a city keeps almost
// all its listings there, not on its own page.
export function districtTitles(wikitext: string, guide: string): string[] {
  const links = [...wikitext.matchAll(/\[\[\s*([^\]|#]+)/g)].map((m) => m[1].trim().replace(/_/g, " "));
  return [...new Set(links.filter((t) => t.startsWith(`${guide}/`)))];
}

// One from each list in turn, so no single district fills the whole page.
export function interleave<T>(lists: T[][]): T[] {
  const out: T[] = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) for (const l of lists) if (i < l.length) out.push(l[i]);
  return out;
}

// Wiki markup out of a description: links, bold and italics, references, templates and tags.
export function plain(text: string): string {
  return text
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>|<ref[^>]*\/>/gi, "")
    .replace(/\{\{[^{}]*\}\}/g, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\[https?:\/\/\S+\s+([^\]]*)\]/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/'{2,}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const SUMMARY_MAX = 240;
const LABEL = { see: "Place to visit", do: "Place to visit", eat: "Place to eat" } as const;
const num = (v?: string) => { const n = parseFloat(v ?? ""); return Number.isFinite(n) ? n : null; };

// The places to visit (See, then Do, in the guide's order) or the places to eat (nearest first) for the guide called `guide`. A listing with no name is dropped, one
// with no position is kept without a distance, and a name is listed once.
export function toNearby(listings: Listing[], guide: string, centre: Point | null, kind: Kind, limit = 25): Nearby[] {
  const wanted = listings.filter((l) => (kind === "eat" ? l.type === "eat" : l.type !== "eat"));
  const seen = new Set<string>();
  const places = [...wanted.filter((l) => l.type !== "do"), ...wanted.filter((l) => l.type === "do")].flatMap((l): Nearby[] => {
    const name = plain(l.fields.name ?? "");
    if (!name || seen.has(name.toLowerCase())) return [];
    seen.add(name.toLowerCase());
    const lat = num(l.fields.lat), lng = num(l.fields.long ?? l.fields.lon);
    const has = lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    const text = plain(l.fields.content ?? "");
    return [{
      id: `${l.type}:${name}`, kind, title: name, label: LABEL[l.type], photo: null,
      summary: text.length > SUMMARY_MAX ? `${text.slice(0, SUMMARY_MAX).replace(/\s+\S*$/, "")}…` : text,
      lat: has ? lat : null, lng: has ? lng : null,
      km: has && centre ? Math.round(distanceKm(centre, { lat, lng }) * 10) / 10 : null,
      url: `https://en.wikivoyage.org/wiki/${encodeURIComponent(guide.replace(/ /g, "_"))}`, source: "Wikivoyage",
    }];
  });
  return (kind === "eat" ? places.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity)) : places).slice(0, limit);
}

type WikiPage = { title: string; thumbnail?: { source: string }; coordinates?: { lat: number; lon: number }[] };
const NEAR_KM = 15;

// A place whose name is also a Wikipedia article gets that article's photo, but only if the article is about somewhere near (a restaurant called "Diana" is
// not the goddess): the article's own position must be within 15 km of the place, or of the destination when the place has none. `renamed` maps the
// title asked for to the title Wikipedia answered with (spaces, redirects).
export function withWikipediaPhotos(places: Nearby[], pages: WikiPage[], renamed: Record<string, string>, centre: Point | null): Nearby[] {
  const by = new Map(pages.map((p) => [p.title, p]));
  return places.map((p) => {
    const page = p.photo ? undefined : by.get(renamed[p.title] ?? p.title);
    const c = page?.coordinates?.[0];
    const from = p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng } : centre;
    if (!page?.thumbnail || !c || !from || distanceKm(from, { lat: c.lat, lng: c.lon }) > NEAR_KM) return p;
    return { ...p, photo: page.thumbnail.source };
  });
}

type CommonsPage = { index?: number; title?: string; imageinfo?: { thumburl?: string; mime?: string }[] };
const GENERIC = new Set(["beach", "temple", "fort", "park", "the", "and", "island", "lake", "falls", "waterfalls", "point", "view", "viewpoint", "museum", "church", "mosque", "road", "old", "new", "sri", "shri"]);

// The first nearby Wikimedia Commons file that is an ordinary photo (not a map, drawing or document) and whose file name mentions the place, as a thumbnail
// address. A photo merely taken close by is often of something else, so the name must match.
export function pickCommons(pages: CommonsPage[], name: string): string | null {
  const words = name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4 && !GENERIC.has(w));
  if (words.length === 0) return null;
  const ranked = [...pages].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  return ranked.find((p) => p.imageinfo?.[0]?.mime === "image/jpeg" && p.imageinfo[0].thumburl && words.some((w) => (p.title ?? "").toLowerCase().includes(w)))?.imageinfo?.[0].thumburl ?? null;
}
