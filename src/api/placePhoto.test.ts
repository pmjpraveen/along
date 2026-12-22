import { findPlacePhoto } from "./placePhoto";

const mockFetch = jest.fn();
beforeEach(() => { mockFetch.mockReset(); globalThis.fetch = mockFetch as never; });

test("US-01 a place's photo is found by searching Wikipedia for its name, without commas", async () => {
  mockFetch.mockResolvedValue({ ok: true, json: async () => ({ query: { pages: { 1: { index: 1, thumbnail: { source: "https://img/1.jpg", width: 1280, height: 720 } } } } }) });
  expect(await findPlacePhoto("Gokarna, India")).toBe("https://img/1.jpg");
  expect(String(mockFetch.mock.calls[0][0])).toContain("gsrsearch=Gokarna%20India");
});

test("US-01 no photo, a failed call, or being offline all give null", async () => {
  mockFetch.mockResolvedValueOnce({ ok: true, json: async () => ({}) });
  expect(await findPlacePhoto("Nowhere")).toBeNull();
  mockFetch.mockResolvedValueOnce({ ok: false });
  expect(await findPlacePhoto("Goa")).toBeNull();
  mockFetch.mockRejectedValueOnce(new Error("offline"));
  expect(await findPlacePhoto("Goa")).toBeNull();
});
