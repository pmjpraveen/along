import { loadNearby } from "./nearbyPlaces";

const mockFetch = jest.fn();
beforeEach(() => { mockFetch.mockReset(); globalThis.fetch = mockFetch as never; });

const nominatim = { ok: true, json: async () => [{ place_id: 1, display_name: "Gokarna, Kumta, Karnataka, India", lat: "14.55", lon: "74.31" }] };
const wiki = { ok: true, json: async () => ({ query: { pages: { 9: { pageid: 9, title: "Mahabaleshwar Temple", extract: "A temple.", coordinates: [{ lat: 14.54, lon: 74.32 }], thumbnail: { source: "https://img/9.jpg" } } } } }) };

test("US-04 places near a destination come from Wikipedia around the spot OpenStreetMap finds for it", async () => {
  mockFetch.mockResolvedValueOnce(nominatim).mockResolvedValueOnce(wiki);
  const r = await loadNearby("Gokarna");
  expect(String(mockFetch.mock.calls[1][0])).toContain("ggscoord=14.55%7C74.31");
  expect(String(mockFetch.mock.calls[1][0])).toContain("ggsradius=10000");
  expect(r).toEqual({ ok: true, places: [expect.objectContaining({ title: "Mahabaleshwar Temple", photo: "https://img/9.jpg" })] });
});

test("US-04 a destination the map cannot find says so, and no Wikipedia call is made", async () => {
  mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [] });
  const r = await loadNearby("Nowhereville");
  expect(r).toEqual({ ok: false, message: "We couldn't find Nowhereville on the map." });
  expect(mockFetch).toHaveBeenCalledTimes(1);
});

test("US-04 a failed Wikipedia call and being offline give plain messages", async () => {
  mockFetch.mockResolvedValueOnce(nominatim).mockResolvedValueOnce({ ok: false, status: 500 });
  expect(await loadNearby("Gokarna")).toEqual({ ok: false, message: "Couldn't load places. Try again." });
  mockFetch.mockRejectedValue(new Error("Network request failed"));
  expect((await loadNearby("Gokarna")).ok).toBe(false);
});
