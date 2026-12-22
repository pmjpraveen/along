import { distanceKm, toNearby } from "./nearbyPlaces";

const centre = { lat: 14.55, lng: 74.31 };
const page = (id: number, title: string, lat: number, lon: number, extract = "A temple by the sea.", thumb = true) =>
  ({ pageid: id, title, extract, coordinates: [{ lat, lon }], ...(thumb ? { thumbnail: { source: `https://img/${id}.jpg` } } : {}) });

test("US-04 distance between two points is in kilometres and zero for the same point", () => {
  expect(distanceKm(centre, centre)).toBe(0);
  expect(distanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(111.19, 1);
});

test("US-04 nearby places are listed nearest first with a photo, a short summary and a Wikipedia link", () => {
  const r = toNearby([page(2, "Far Beach", 14.6, 74.31), page(1, "Mahabaleshwar Temple", 14.551, 74.31)], centre);
  expect(r.map((p) => p.title)).toEqual(["Mahabaleshwar Temple", "Far Beach"]);
  expect(r[0]).toMatchObject({ id: "1", photo: "https://img/1.jpg", url: "https://en.wikipedia.org/?curid=1" });
  expect(r[0].km).toBeLessThan(r[1].km);
});

test("US-04 an article with no coordinates or no text is skipped, a repeat is listed once, and a long summary is cut at a word", () => {
  const long = `${"word ".repeat(100)}end`;
  const r = toNearby([
    { pageid: 1, title: "No coords", extract: "Text" },
    page(2, "No text", 14.55, 74.31, "  "),
    page(3, "Long", 14.55, 74.32, long, false),
    page(3, "Long again", 14.55, 74.32),
  ], centre);
  expect(r.map((p) => p.title)).toEqual(["Long"]);
  expect(r[0].summary.length).toBeLessThanOrEqual(241);
  expect(r[0].summary.endsWith("…")).toBe(true);
  expect(r[0].photo).toBeNull();
});

test("US-04 places with a photo are listed before nearer ones without", () => {
  const r = toNearby([page(1, "Village", 14.55, 74.31, "A village.", false), page(2, "Beach", 14.6, 74.31)], centre);
  expect(r.map((p) => p.title)).toEqual(["Beach", "Village"]);
});

test("US-04 the list is capped", () => {
  const many = Array.from({ length: 40 }, (_, i) => page(i + 1, `P${i}`, 14.55 + i / 1000, 74.31));
  expect(toNearby(many, centre)).toHaveLength(20);
  expect(toNearby(many, centre, 5)).toHaveLength(5);
});
