import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import Places from "../../app/trip/[id]/places";

const mockCreate = jest.fn();
const mockDelete = jest.fn();
jest.mock("../api/itinerary", () => ({
  loadItinerary: async () => ({ ok: true, trip: { name: "Goa", start_date: "2026-12-24", end_date: "2026-12-26" }, items: [] }),
  createItem: (...a: unknown[]) => mockCreate(...a),
  deleteItem: (...a: unknown[]) => mockDelete(...a),
}));
jest.mock("../api/trips", () => ({ loadTripStatus: async () => ({ ok: true, destination: "Gokarna, India", moreDestinations: ["Yana, India"] }) }));
const mockNearby = jest.fn();
jest.mock("../api/nearbyPlaces", () => ({
  loadNearby: (...a: unknown[]) => mockNearby(...a),
}));
const sights = () => ({ ok: true, places: [{ id: "9", kind: "see", label: "Place to visit", source: "Wikivoyage", title: "Mahabaleshwar Temple", summary: "A temple by the sea.", photo: null, lat: 14.54, lng: 74.32, km: 1.2, url: "https://en.wikipedia.org/?curid=9" }] });
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock("expo-router", () => ({ useLocalSearchParams: () => ({ id: "t1" }), useRouter: () => ({ back: jest.fn() }) }));

beforeEach(() => { jest.clearAllMocks(); mockCreate.mockResolvedValue({ ok: true }); mockNearby.mockImplementation(async () => sights()); });

test("US-04 a nearby place is added to the chosen day with its map position, and only once", async () => {
  await render(<Places />);
  expect(await screen.findByText("Mahabaleshwar Temple")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Add Mahabaleshwar Temple" }));
  expect(mockCreate).not.toHaveBeenCalled();   // nothing is added until a day is picked
  await fireEvent.press(screen.getByRole("button", { name: /Day 2 · 25 Dec/ }));
  await waitFor(() => expect(screen.getByLabelText("Mahabaleshwar Temple added")).toBeTruthy());
  expect(mockCreate).toHaveBeenCalledTimes(1);
  expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ tripId: "t1", title: "Mahabaleshwar Temple", day: "2026-12-25", location: { text: "Mahabaleshwar Temple", url: null, place: { lat: 14.54, lng: 74.32, name: "Mahabaleshwar Temple" } } }));
});

test("US-04 a place that fails to save stays addable", async () => {
  mockCreate.mockResolvedValue({ ok: false, message: "Couldn't save the item. Try again." });
  await render(<Places />);
  await fireEvent.press(await screen.findByRole("button", { name: /^Add / }));
  await fireEvent.press(screen.getByRole("button", { name: /Day 1 · 24 Dec/ }));
  await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
  expect(screen.queryByLabelText("Mahabaleshwar Temple added")).toBeNull();
  expect(await screen.findByRole("button", { name: "Add Mahabaleshwar Temple" })).toBeTruthy();
});

test("US-04 a trip with several places lets you look for places to visit near each one", async () => {
  await render(<Places />);
  await screen.findByText("Mahabaleshwar Temple");
  expect(mockNearby).toHaveBeenLastCalledWith("Gokarna, India", "see");
  await fireEvent.press(screen.getByRole("tab", { name: "Places near Yana, India" }));
  await waitFor(() => expect(mockNearby).toHaveBeenLastCalledWith("Yana, India", "see"));
});

test("US-04 the Restaurants tab asks for places to eat near the same place, and a place added from it is added like any other", async () => {
  mockNearby.mockImplementation(async (_p: string, kind: string) => (kind === "eat"
    ? { ok: true, places: [{ id: "8", kind: "eat", label: "Place to eat", source: "Wikivoyage", title: "Woodlands", summary: "Vegetarian thalis", photo: null, lat: 13.3, lng: 74.7, km: 0.4, url: "https://www.openstreetmap.org/node/8" }] }
    : sights()));
  await render(<Places />);
  await fireEvent.press(await screen.findByRole("tab", { name: "Restaurants" }));
  expect(await screen.findByText("Woodlands")).toBeTruthy();
  expect(mockNearby).toHaveBeenLastCalledWith("Gokarna, India", "eat");
  await fireEvent.press(screen.getByRole("button", { name: "Add Woodlands" }));
  await fireEvent.press(screen.getByRole("button", { name: /Day 1 · 24 Dec/ }));
  await waitFor(() => expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ title: "Woodlands", description: "Vegetarian thalis" })));
});

test("US-04 tapping a place shows its whole description", async () => {
  await render(<Places />);
  const row = await screen.findByRole("button", { name: "Mahabaleshwar Temple" });
  expect(screen.getByText("A temple by the sea.").props.numberOfLines).toBe(1);
  await fireEvent.press(row);
  expect(screen.getByText("A temple by the sea.").props.numberOfLines).toBeUndefined();
});

test("US-04 a place just added can be undone, which removes its plan and offers + again", async () => {
  mockCreate.mockResolvedValue({ ok: true, id: "item-1" });
  mockDelete.mockResolvedValue({ ok: true });
  await render(<Places />);
  await fireEvent.press(await screen.findByRole("button", { name: "Add Mahabaleshwar Temple" }));
  await fireEvent.press(screen.getByRole("button", { name: /Day 1 · 24 Dec/ }));
  await fireEvent.press(await screen.findByRole("button", { name: "Undo" }));
  expect(mockDelete).toHaveBeenCalledWith("item-1");
  expect(await screen.findByRole("button", { name: "Add Mahabaleshwar Temple" })).toBeTruthy();
  expect(screen.queryByLabelText("Mahabaleshwar Temple added")).toBeNull();
});
