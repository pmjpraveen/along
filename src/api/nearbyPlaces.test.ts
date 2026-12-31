import { loadNearby } from "./nearbyPlaces";

const mockFetch = jest.fn();
beforeEach(() => { mockFetch.mockReset(); globalThis.fetch = mockFetch as never; });

const nominatim = { ok: true, json: async () => [{ place_id: 1, display_name: "Udupi, Karnataka, India", lat: "13.34", lon: "74.74" }] };
const guide = (title: string, text: string) => ({ ok: true, json: async () => ({ query: { pages: { 1: { title, revisions: [{ slots: { main: { "*": text } } }] } } } }) });
const missing = { ok: true, json: async () => ({ query: { pages: { "-1": { title: "Udupi", missing: "" } } } }) };
const text = "== See ==\n{{see|name=Sri Krishna Temple|lat=13.341|long=74.752|content=A temple.}}\n== Eat ==\n{{eat|name=Woodlands|lat=13.339|long=74.751|content=Thalis.}}";
const urls = () => mockFetch.mock.calls.map((c) => decodeURIComponent(String(c[0])));

test("US-04 places to visit are read from the destination's Wikivoyage guide, with distances from the spot the map finds for it", async () => {
  mockFetch.mockImplementation(async (u: string) => (String(u).includes("nominatim") ? nominatim : guide("Udupi", text)));
  const r = await loadNearby("Udupi, India", "see");
  expect(urls().some((u) => u.includes("wikivoyage.org") && u.includes("titles=Udupi"))).toBe(true);
  expect(r).toEqual({ ok: true, guide: "Udupi", places: [expect.objectContaining({ title: "Sri Krishna Temple", kind: "see", km: expect.any(Number) })] });
});

test("US-04 restaurants come from the same guide's Eat listings", async () => {
  mockFetch.mockImplementation(async (u: string) => (String(u).includes("nominatim") ? nominatim : guide("Udupi", text)));
  const r = await loadNearby("Udupi", "eat");
  expect(r).toEqual({ ok: true, guide: "Udupi", places: [expect.objectContaining({ title: "Woodlands", kind: "eat" })] });
});

test("US-04 a name with no guide of its own uses the best search match, and no match at all gives an empty list", async () => {
  mockFetch.mockImplementation(async (u: string) => {
    const s = decodeURIComponent(String(u));
    if (s.includes("nominatim")) return nominatim;
    if (s.includes("list=search")) return { ok: true, json: async () => ({ query: { search: [{ title: "Udupi District" }] } }) };
    return s.includes("titles=Udupi District") ? guide("Udupi District", text) : missing;
  });
  expect(await loadNearby("Udupi", "see")).toEqual(expect.objectContaining({ ok: true, guide: "Udupi District" }));
  mockFetch.mockImplementation(async (u: string) => (String(u).includes("nominatim") ? nominatim : String(u).includes("list=search") ? { ok: true, json: async () => ({ query: { search: [] } }) } : missing));
  expect(await loadNearby("Nowhere", "see")).toEqual({ ok: true, places: [], guide: null });
});

test("US-04 places still list when the map cannot place the destination, just without distances", async () => {
  mockFetch.mockImplementation(async (u: string) => (String(u).includes("nominatim") ? { ok: true, json: async () => [] } : guide("Udupi", text)));
  const r = await loadNearby("Udupi", "see");
  expect(r.ok && r.places[0].km).toBeNull();
});

test("US-04 a failed call and being offline give plain messages", async () => {
  mockFetch.mockImplementation(async (u: string) => (String(u).includes("nominatim") ? nominatim : { ok: false, status: 500 }));
  expect(await loadNearby("Udupi", "see")).toEqual({ ok: false, message: "Couldn't load places. Try again." });
  mockFetch.mockRejectedValue(new Error("Network request failed"));
  expect((await loadNearby("Udupi", "see")).ok).toBe(false);
});

test("US-04 places to visit get a nearby Commons photo when no Wikipedia article gives one, and restaurants get none", async () => {
  mockFetch.mockImplementation(async (u: string) => {
    const s = String(u);
    if (s.includes("nominatim")) return nominatim;
    if (s.includes("commons.wikimedia.org")) return { ok: true, json: async () => ({ query: { pages: { 5: { index: 1, title: "File:Sri Krishna Temple at dusk.jpg", imageinfo: [{ mime: "image/jpeg", thumburl: "https://img/c.jpg" }] } } } }) };
    if (s.includes("en.wikipedia.org")) return { ok: true, json: async () => ({ query: { pages: {} } }) };
    return guide("Udupi", text);
  });
  const see = await loadNearby("Udupi", "see");
  expect(see.ok && see.places[0].photo).toBe("https://img/c.jpg");
  expect(urls().some((u) => u.includes("gsrsearch=Sri Krishna Temple Udupi"))).toBe(true);
  mockFetch.mockClear();
  const eat = await loadNearby("Udupi", "eat");
  expect(eat.ok && eat.places[0].photo).toBeNull();
  expect(urls().some((u) => u.includes("commons") || u.includes("wikipedia.org"))).toBe(false);
});

test("US-04 when a name search finds no Commons photo, one taken within 1 km that mentions the place is used", async () => {
  mockFetch.mockImplementation(async (u: string) => {
    const s = String(u);
    if (s.includes("nominatim")) return nominatim;
    if (s.includes("generator=geosearch")) return { ok: true, json: async () => ({ query: { pages: { 5: { index: 1, title: "File:Krishna temple.jpg", imageinfo: [{ mime: "image/jpeg", thumburl: "https://img/near.jpg" }] } } } }) };
    if (s.includes("commons.wikimedia.org") || s.includes("en.wikipedia.org")) return { ok: true, json: async () => ({ query: { pages: {} } }) };
    return guide("Udupi", text);
  });
  const see = await loadNearby("Udupi", "see");
  expect(see.ok && see.places[0].photo).toBe("https://img/near.jpg");
  expect(urls().some((u) => u.includes("ggscoord=13.341|74.752"))).toBe(true);
});

test("US-04 a big city's places come from its district guides too, mixed, after the main guide's own", async () => {
  const page = (title: string, t: string) => ({ title, revisions: [{ slots: { main: { "*": t } } }] });
  const see = (...n: string[]) => "== See ==\n" + n.map((x) => `{{see|name=${x}}}`).join("\n");
  mockFetch.mockImplementation(async (u: string) => {
    const s = decodeURIComponent(String(u));
    if (s.includes("nominatim")) return nominatim;
    if (s.includes("commons.wikimedia.org") || s.includes("en.wikipedia.org")) return { ok: true, json: async () => ({ query: { pages: {} } }) };
    // Wikivoyage answers several titles in its own order.
    if (s.includes("Kyoto/")) return { ok: true, json: async () => ({ query: { pages: { 2: page("Kyoto/North", see("Golden Pavilion")), 3: page("Kyoto/Central", see("Nijo Castle", "Imperial Palace")) } } }) };
    return guide("Kyoto", "[[Kyoto/Central]] [[Kyoto/North]]\n" + see("Funaoka Onsen"));
  });
  const r = await loadNearby("Kyoto, Japan", "see");
  expect(r.ok && r.places.map((p) => p.title)).toEqual(["Funaoka Onsen", "Nijo Castle", "Golden Pavilion", "Imperial Palace"]);
});
