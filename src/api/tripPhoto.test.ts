import { cleanPlace, isDownloadUrl, pickUnsplash } from "../../supabase/functions/trip-photo/logic";
import { findTripPhoto } from "./tripPhoto";

const mockInvoke = jest.fn();
jest.mock("./supabase", () => ({ supabase: { functions: { invoke: (...a: unknown[]) => mockInvoke(...a) } } }));
const mockWiki = jest.fn();
jest.mock("./placePhoto", () => ({ findPlacePhoto: (...a: unknown[]) => mockWiki(...a) }));
beforeEach(() => { jest.clearAllMocks(); mockWiki.mockResolvedValue("https://img/wiki.jpg"); });

const found = { url: "https://images.unsplash.com/photo-1", photographer: "Jane", link: "https://unsplash.com/@jane?utm_source=along&utm_medium=referral", download: "https://api.unsplash.com/photos/1/download" };

test("US-01 the trip photo comes from Unsplash, with its photographer credited", async () => {
  mockInvoke.mockResolvedValue({ data: { photo: found }, error: null });
  expect(await findTripPhoto("Goa, India")).toEqual({ url: found.url, credit: "by Jane on Unsplash", link: found.link, download: found.download });
  expect(mockInvoke).toHaveBeenCalledWith("trip-photo", { body: { place: "Goa, India" } });
  expect(mockWiki).not.toHaveBeenCalled();
});

test("US-01 with no Unsplash photo, a failed call or being offline, Wikipedia is used", async () => {
  const wiki = { url: "https://img/wiki.jpg", credit: "from Wikipedia", link: null };
  mockInvoke.mockResolvedValueOnce({ data: { photo: null }, error: null });
  expect(await findTripPhoto("Goa")).toEqual(wiki);
  mockInvoke.mockResolvedValueOnce({ data: null, error: new Error("503") });
  expect(await findTripPhoto("Goa")).toEqual(wiki);
  mockInvoke.mockRejectedValueOnce(new Error("offline"));
  mockWiki.mockResolvedValueOnce(null);
  expect(await findTripPhoto("Goa")).toBeNull();
});

test("US-01 the function sends plain place words and passes on only Unsplash addresses", () => {
  expect(cleanPlace("Gokarna,  India&per_page=80")).toBe("Gokarna India per page 80");
  expect(cleanPlace(7)).toBe("");
  const raw = (url: string) => ({ urls: { regular: url }, user: { name: "Jane", links: { html: "https://unsplash.com/@jane" } }, links: { download_location: found.download } });
  expect(pickUnsplash({ results: [raw("https://evil.example/a.jpg"), raw(found.url)] })).toEqual(found);
  expect(pickUnsplash({ errors: ["Rate Limit Exceeded"] })).toBeNull();
  expect(isDownloadUrl("https://evil.example/photos/1")).toBe(false);
});
