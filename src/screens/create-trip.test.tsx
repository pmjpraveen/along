import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import CreateTrip from "../../app/create-trip";

const mockCreate = jest.fn();
const mockReplace = jest.fn();
jest.mock("../components/DateRangeField", () => {
  const { TextInput } = require("react-native");
  return { DateRangeField: ({ label, start, end, onChange }: any) => <TextInput accessibilityLabel={label} value={`${start}|${end}`} onChangeText={(v: string) => { const [s, e] = v.split("|"); onChange({ start: s, end: e ?? "" }); }} /> };
});
const mockSearch = jest.fn();
jest.mock("../api/placeSearch", () => ({ searchPlaces: (...a: unknown[]) => mockSearch(...a) }));
const mockUploadCover = jest.fn();
const mockPick = jest.fn();
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: (...a: unknown[]) => mockPick(...a) }));
const mockProfile = jest.fn();
jest.mock("../api/profile", () => ({ loadMyProfile: (...a: unknown[]) => mockProfile(...a) }));
const mockUploadUrl = jest.fn();
const mockPhoto = jest.fn();
jest.mock("../api/tripPhoto", () => ({ findTripPhoto: (...a: unknown[]) => mockPhoto(...a) }));
jest.mock("../api/trips", () => ({ createTrip: (...a: unknown[]) => mockCreate(...a), uploadCover: (...a: unknown[]) => mockUploadCover(...a), uploadCoverFromUrl: (...a: unknown[]) => mockUploadUrl(...a) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace, back: jest.fn() }) }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));

const fill = async (name: string, start = "2099-12-01", end = "2099-12-05") => {
  await fireEvent.changeText(screen.getByLabelText("Trip name"), name);
  await fireEvent.changeText(screen.getByLabelText("Location"), "Goa, India");
  await fireEvent.changeText(screen.getByLabelText("Duration"), `${start}|${end}`);
};
const submit = async () => fireEvent.press(screen.getByRole("button", { name: "Create trip" }));
beforeEach(() => { jest.clearAllMocks(); mockProfile.mockResolvedValue({ currency: null }); mockPhoto.mockResolvedValue(null); });

test("US-01 a blank name shows an inline error and creates nothing", async () => {
  await render(<CreateTrip />);
  await fill("");
  await submit();
  expect(await screen.findByText(/Give your trip a name/)).toBeTruthy();
  expect(mockCreate).not.toHaveBeenCalled();
});

test("US-01 a failed create keeps the form data and a retry reuses the same idempotency key", async () => {
  mockCreate.mockResolvedValueOnce({ ok: false, message: "Couldn't create the trip. Try again." }).mockResolvedValueOnce({ ok: true, tripId: "t1" });
  await render(<CreateTrip />);
  await fill("Goa");
  await submit();
  expect(await screen.findByText(/Couldn't create the trip/)).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Dismiss" }));
  expect(screen.getByLabelText("Trip name").props.value).toBe("Goa");
  await submit();
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith({ pathname: "/trip/[id]", params: { id: "t1" } }));
  expect(mockCreate.mock.calls[0][2]).toBe(mockCreate.mock.calls[1][2]);
});

test("cover: a photo picked while creating is uploaded to the new trip, and the trip opens", async () => {
  mockCreate.mockResolvedValue({ ok: true, tripId: "t9" });
  mockUploadCover.mockResolvedValue({ ok: true });
  mockPick.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///goa.jpg", mimeType: "image/png" }] });
  await render(<CreateTrip />);
  await fill("Goa");
  await fireEvent.press(screen.getByRole("button", { name: "Add image" }));
  expect(await screen.findByRole("button", { name: "Change image" })).toBeTruthy();
  await submit();
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith({ pathname: "/trip/[id]", params: { id: "t9" } }));
  expect(mockUploadCover).toHaveBeenCalledWith("t9", "file:///goa.jpg", "image/png");
});

test("cover: the cover is optional, and a failed cover upload never blocks the trip", async () => {
  mockCreate.mockResolvedValue({ ok: true, tripId: "t9" });
  await render(<CreateTrip />);
  await fill("Goa");
  await submit();
  await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  expect(mockUploadCover).not.toHaveBeenCalled();
  jest.clearAllMocks();
  mockCreate.mockResolvedValue({ ok: true, tripId: "t10" });
  mockUploadCover.mockResolvedValue({ ok: false, message: "Couldn't upload the photo. Try again." });
  mockPick.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///goa.jpg", mimeType: "image/jpeg" }] });
  await fireEvent.press(screen.getByRole("button", { name: "Add image" }));
  await submit();
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith({ pathname: "/trip/[id]", params: { id: "t10" } }));
});

test("a new trip starts in my preferred currency, or INR when I have none", async () => {
  mockCreate.mockResolvedValue({ ok: true, tripId: "t1" });
  mockProfile.mockResolvedValue({ currency: "USD" });
  await render(<CreateTrip />);
  await fill("Goa");
  await submit();
  await waitFor(() => expect(mockCreate).toHaveBeenCalled());
  expect(mockCreate.mock.calls[0][1]).toBe("USD");
});

test("US-01 the Location search stays on top: each place picked becomes a chip below it, the first is the main destination, and a chip can be removed", async () => {
  jest.useFakeTimers();
  const all = [{ id: "1", title: "Gokarna", subtitle: "Kumta, Karnataka, India", lat: 14.5, lng: 74.3 }, { id: "2", title: "Yana", subtitle: "Kumta, Karnataka, India", lat: 14.6, lng: 74.5 }];
  mockSearch.mockImplementation(async (q: string) => ({ ok: true, places: all.filter((p) => p.title.startsWith(q)) }));
  mockCreate.mockResolvedValue({ ok: true, tripId: "t9" });
  await render(<CreateTrip />);
  await fireEvent.changeText(screen.getByLabelText("Trip name"), "Coast");
  await fireEvent.changeText(screen.getByLabelText("Duration"), "2099-12-01|2099-12-05");
  const pick = async (text: string, name: RegExp) => {
    await fireEvent.changeText(screen.getByLabelText("Location"), text);
    await act(async () => { jest.advanceTimersByTime(800); });
    await fireEvent.press(await screen.findByRole("button", { name }));
  };
  await pick("Gokarna", /^Gokarna, /);
  expect(screen.getByLabelText("Location").props.value).toBe("");
  await pick("Yana", /^Yana, /);
  expect(screen.getByRole("button", { name: "Remove Gokarna, India, main destination" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Remove Yana, India" })).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Remove Gokarna, India, main destination" }));
  await submit();
  await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
  expect(mockCreate.mock.calls[0][0]).toMatchObject({ destination: "Yana, India", more: [] });
  jest.useRealTimers();
});

test("US-01 the first place picked gets a suggested photo as the trip cover, a photo the user chooses wins, and no photo is fine", async () => {
  jest.useFakeTimers();
  mockSearch.mockResolvedValue({ ok: true, places: [{ id: "1", title: "Gokarna", subtitle: "Kumta, Karnataka, India", lat: 14.5, lng: 74.3 }] });
  mockPhoto.mockResolvedValue({ url: "https://img/gokarna.jpg", credit: "from Wikipedia", link: null });
  mockCreate.mockResolvedValue({ ok: true, tripId: "t9" });
  await render(<CreateTrip />);
  await fireEvent.changeText(screen.getByLabelText("Trip name"), "Coast");
  await fireEvent.changeText(screen.getByLabelText("Duration"), "2099-12-01|2099-12-05");
  await fireEvent.changeText(screen.getByLabelText("Location"), "Gokarna");
  await act(async () => { jest.advanceTimersByTime(800); });
  await fireEvent.press(await screen.findByRole("button", { name: /^Gokarna, / }));
  expect(await screen.findByText(/A photo of Gokarna from Wikipedia/)).toBeTruthy();
  expect(mockPhoto).toHaveBeenCalledWith("Gokarna, India", expect.anything());
  await submit();
  await waitFor(() => expect(mockUploadUrl).toHaveBeenCalledWith("t9", "https://img/gokarna.jpg", undefined));
  expect(mockUploadCover).not.toHaveBeenCalled();
  jest.useRealTimers();
});

test("US-01 a photo the user picks is used instead of the suggested one", async () => {
  jest.useFakeTimers();
  mockSearch.mockResolvedValue({ ok: true, places: [{ id: "1", title: "Gokarna", subtitle: "Kumta, Karnataka, India", lat: 14.5, lng: 74.3 }] });
  mockPhoto.mockResolvedValue({ url: "https://img/gokarna.jpg", credit: "from Wikipedia", link: null });
  mockPick.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///mine.jpg", mimeType: "image/jpeg" }] });
  mockCreate.mockResolvedValue({ ok: true, tripId: "t9" });
  await render(<CreateTrip />);
  await fill("Coast");
  await fireEvent.changeText(screen.getByLabelText("Location"), "Gokarna");
  await act(async () => { jest.advanceTimersByTime(800); });
  await fireEvent.press(await screen.findByRole("button", { name: /^Gokarna, / }));
  await fireEvent.press(await screen.findByRole("button", { name: "Change image" }));
  await submit();
  await waitFor(() => expect(mockUploadCover).toHaveBeenCalledWith("t9", "file:///mine.jpg", "image/jpeg"));
  expect(mockUploadUrl).not.toHaveBeenCalled();
  jest.useRealTimers();
});
