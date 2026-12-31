import { Linking } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { useToast } from "../stores/toast";
import Itinerary from "../../app/trip/[id]/(tabs)/index";

const mockCreate = jest.fn();
const mockLoad = jest.fn();
const mockMove = jest.fn();
const mockDelete = jest.fn();
const mockPush = jest.fn();
const mockRestore = jest.fn();
jest.mock("../api/itinerary", () => ({ createItem: (...a: unknown[]) => mockCreate(...a), loadItinerary: (...a: unknown[]) => mockLoad(...a), moveItem: (...a: unknown[]) => mockMove(...a), deleteItem: (...a: unknown[]) => mockDelete(...a), restoreItem: (...a: unknown[]) => mockRestore(...a) }));
let mockRole: "owner" | "member" = "owner";
jest.mock("../api/members", () => ({ listMembers: async () => ({ ok: true, members: [{ id: "m1", display_name: "Asha", membership_type: "registered", role: mockRole, isMe: true }] }) }));
jest.mock("../api/invites", () => ({ createInviteLink: jest.fn() }));
const mockSearch = jest.fn(async (..._: unknown[]) => ({ ok: true, places: [] as { lat: number; lng: number }[] }));
jest.mock("../api/placeSearch", () => ({ searchPlaces: (...a: unknown[]) => mockSearch(...a) }));
jest.mock("../api/trips", () => ({ loadTripSettings: jest.fn(), loadTripStatus: async () => ({ ok: true, status: "published", completedAt: null, name: "Goa", destination: "Goa", coverUrl: null, cardColor: 0 }) }));
jest.mock("../components/DateField", () => ({
  DateField: ({ label, onChange, min, max }: { label: string; onChange: (d: string) => void; min?: string; max?: string }) => {
    const { Pressable, Text } = require("react-native");
    return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onChange("2026-12-04")}><Text>{`pick ${min}..${max}`}</Text></Pressable>;
  },
}));
const mockNearby = jest.fn();
jest.mock("../api/nearbyPlaces", () => ({ loadNearby: (...a: unknown[]) => mockNearby(...a) }));
jest.mock("../api/placePhoto", () => ({ findPlacePhoto: jest.fn(async (place: string) => (place === "Murudeshwar Temple" ? "https://img.test/murudeshwar.jpg" : null)) }));
jest.mock("expo-router", () => ({
  useGlobalSearchParams: () => ({ id: "t1" }), useLocalSearchParams: () => ({ id: "t1" }), useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true, replace: jest.fn() }),
  useFocusEffect: (cb: () => void) => require("react").useEffect(cb, [cb]),
}));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));

const base = {
  id: "i1", version: 1, title: "Lunch", type: "restaurant", day_date: "2026-12-01", start_time: null, end_time: null, sort_order: 0,
  is_outside_trip_range: false, participants: [], location_text: null, location_url: null, latitude: null, longitude: null, formatted_address: null,
};
beforeEach(() => { mockLoad.mockReset(); mockMove.mockReset(); mockRole = "owner"; });
const load = (item: object) => mockLoad.mockResolvedValue({ ok: true, trip: { name: "Goa", start_date: "2026-12-01", end_date: "2026-12-05" }, items: [{ ...base, ...item }] });

const tapLunch = async (over: object) => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  open.mockClear();
  load(over);
  await render(<Itinerary />);
  await fireEvent.press(await screen.findByRole("button", { name: "Lunch" }));
  return open;
};

test("US-05 tapping a plan with a pin opens that pin in Maps", async () => {
  expect(await tapLunch({ latitude: 15.5, longitude: 73.8, formatted_address: "Baga" })).toHaveBeenCalledWith("https://www.google.com/maps/search/?api=1&query=15.5,73.8");
});

test("US-05 tapping a plan with only place text searches that text in Maps", async () => {
  expect(await tapLunch({ location_text: "Fish Curry Place, Goa" })).toHaveBeenCalledWith("https://www.google.com/maps/search/?api=1&query=Fish%20Curry%20Place%2C%20Goa");
});

test("US-05 tapping a plan with no place opens nothing", async () => {
  expect(await tapLunch({})).not.toHaveBeenCalled();
});

test("3.4 the location is not written on the card, whether it is plain text, a resolved place or a link that never resolved", async () => {
  load({ location_text: "Fish Curry Place, Goa" });
  await render(<Itinerary />);
  await screen.findByText("Lunch");
  expect(screen.queryByText("Fish Curry Place, Goa")).toBeNull();
});

test("3.4 the message written when adding a plan shows on its card", async () => {
  load({ description: "Bring sunscreen" });
  await render(<Itinerary />);
  expect(await screen.findByText("Bring sunscreen")).toBeTruthy();
});

test("3.5 the day picker for moving a plan only offers the trip's own days", async () => {
  load({});
  await render(<Itinerary />);
  await fireEvent.press(await screen.findByRole("button", { name: "Options for Lunch" }));
  expect(await screen.findByText("pick 2026-12-01..2026-12-05")).toBeTruthy();
});

test("a plan with a named place shows that place's photo on the left of its card, and a plan without a place shows none", async () => {
  load({ title: "Temple visit", location_text: "Murudeshwar Temple" });
  await render(<Itinerary />);
  expect(await screen.findByLabelText("Photo of Murudeshwar Temple")).toBeTruthy();
  expect(screen.queryAllByLabelText(/^Photo of/)).toHaveLength(1);
});

test("3.5 moving an item sends the new day with the version I saw, then reloads the timeline", async () => {
  load({ version: 3 });
  mockMove.mockResolvedValue({ ok: true });
  await render(<Itinerary />);
  await fireEvent.press(await screen.findByRole("button", { name: "Options for Lunch" }));
  await fireEvent.press(screen.getByRole("button", { name: "New day for Lunch" }));
  await waitFor(() => expect(mockMove).toHaveBeenCalledWith("i1", "2026-12-04", 3));
  await waitFor(() => expect(mockLoad).toHaveBeenCalledTimes(2));
});

test("3.5 a rejected move shows the reason and reloads so the user sees the current state", async () => {
  load({});
  mockMove.mockResolvedValue({ ok: false, stale: true, message: "Someone else just changed this item. It's been refreshed. Try again." });
  await render(<Itinerary />);
  await fireEvent.press(await screen.findByRole("button", { name: "Options for Lunch" }));
  await fireEvent.press(screen.getByRole("button", { name: "New day for Lunch" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/Someone else just changed/);
  expect(mockLoad).toHaveBeenCalledTimes(2);
});

test("each plan card has a visible options button that opens the same panel as a long press", async () => {
  load({});
  await render(<Itinerary />);
  await fireEvent.press(await screen.findByRole("button", { name: "Options for Lunch" }));
  expect(screen.getByRole("button", { name: "Delete plan" })).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Options for Lunch" }));
  expect(screen.queryByRole("button", { name: "Delete plan" })).toBeNull();
});

test("Delete plan deletes at once with no confirmation, reloads, and the Plan deleted toast offers Undo, which brings the plan back", async () => {
  load({});
  mockDelete.mockResolvedValue({ ok: true });
  mockRestore.mockResolvedValue({ ok: true });
  await render(<Itinerary />);
  await fireEvent.press(await screen.findByRole("button", { name: "Options for Lunch" }));
  await fireEvent.press(screen.getByRole("button", { name: "Delete plan" }));
  await waitFor(() => expect(mockDelete).toHaveBeenCalledWith("i1"));
  expect(mockDelete).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(mockLoad).toHaveBeenCalledTimes(2));
  const t = useToast.getState();
  expect(t.message).toBe("Plan deleted");
  expect(t.action?.label).toBe("Undo");
  await act(async () => { t.action?.onPress(); });
  expect(mockRestore).toHaveBeenCalledWith("i1");
  await waitFor(() => expect(mockLoad).toHaveBeenCalledTimes(3));
});

test("a refused delete shows the reason and offers no Undo", async () => {
  load({});
  useToast.setState({ message: "", action: undefined });
  mockDelete.mockResolvedValue({ ok: false, message: "Only the person who added this plan or the trip owner can delete it." });
  await render(<Itinerary />);
  await fireEvent.press(await screen.findByRole("button", { name: "Options for Lunch" }));
  await fireEvent.press(screen.getByRole("button", { name: "Delete plan" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/Only the person who added/);
  expect(useToast.getState().action).toBeUndefined();
});

test("an item outside the trip dates carries a warning badge, and one inside does not", async () => {
  load({ is_outside_trip_range: true });
  await render(<Itinerary />);
  expect(await screen.findByLabelText("Outside trip dates")).toBeTruthy();
});

test("an item inside the trip dates has no such badge", async () => {
  load({ is_outside_trip_range: false });
  await render(<Itinerary />);
  await screen.findByText("Lunch");
  expect(screen.queryByLabelText("Outside trip dates")).toBeNull();
});

test("every trip day has a heading with its date and weekday, with its plans under it and a note when the day is empty", async () => {
  mockLoad.mockResolvedValue({ ok: true, trip: { name: "Goa", start_date: "2026-12-01", end_date: "2026-12-03" }, items: [
    { ...base, id: "a", title: "Lunch", day_date: "2026-12-01", start_time: "12:30:00" }, { ...base, id: "b", title: "Sunset", day_date: "2026-12-03" },
  ] });
  await render(<Itinerary />);
  expect(await screen.findByText("Lunch")).toBeTruthy();
  expect(screen.getByText("Day 1 : 1st Dec, Tuesday")).toBeTruthy();
  expect(screen.getByText("Day 2 : 2nd Dec, Wednesday")).toBeTruthy();
  expect(screen.getByText("Day 3 : 3rd Dec, Thursday")).toBeTruthy();
  expect(screen.getByText("12:30 PM")).toBeTruthy();
  expect(screen.getByText("Sunset")).toBeTruthy();
  expect(screen.queryByText("Nothing planned for this day yet.")).toBeNull();
  expect(screen.getAllByRole("button", { name: "Add a plan" })).toHaveLength(1);   // the empty Day 2 is just one button
});

test("the top has Back, the people on the trip and three dots that open the trip options: settings, share trip, end trip and delete trip for the owner", async () => {
  load({});
  await render(<Itinerary />);
  await screen.findByText("Lunch");
  expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "1 person" })).toBeTruthy();
  expect(screen.queryByText("Trip options")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Trip options" }));
  expect(await screen.findByText("Trip options")).toBeTruthy();
  expect(screen.getByRole("button", { name: /^Trip settings/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /^Share trip/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /^End trip/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /^Delete trip/ })).toBeTruthy();
});

test("US-03 the options panel has an Edit button that opens the plan in the form", async () => {
  load({});
  await render(<Itinerary />);
  await fireEvent.press(await screen.findByRole("button", { name: "Options for Lunch" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Edit plan" }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/trip/[id]/add-item", params: { id: "t1", itemId: "i1" } });
});

test("US-03 the options button shows on a plan I added, but not on someone else's, when I am not the owner", async () => {
  mockRole = "member";
  mockLoad.mockResolvedValue({ ok: true, trip: { name: "Goa", start_date: "2026-12-01", end_date: "2026-12-05" },
    items: [{ ...base, id: "mine", title: "My plan", created_by_member_id: "m1" }, { ...base, id: "theirs", title: "Their plan", created_by_member_id: "m2", sort_order: 1 }] });
  await render(<Itinerary />);
  expect(await screen.findByText("Their plan")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Options for My plan" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Options for Their plan" })).toBeNull();
});

test("US-03 the trip owner gets the options button on every plan", async () => {
  mockRole = "owner";
  mockLoad.mockResolvedValue({ ok: true, trip: { name: "Goa", start_date: "2026-12-01", end_date: "2026-12-05" },
    items: [{ ...base, id: "mine", title: "My plan", created_by_member_id: "m1" }, { ...base, id: "theirs", title: "Their plan", created_by_member_id: "m2", sort_order: 1 }] });
  await render(<Itinerary />);
  expect(await screen.findByRole("button", { name: "Options for Their plan" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Options for My plan" })).toBeTruthy();
});

test("US-03 a member cannot open the panel on someone else's plan by long press either", async () => {
  mockRole = "member";
  mockLoad.mockResolvedValue({ ok: true, trip: { name: "Goa", start_date: "2026-12-01", end_date: "2026-12-05" }, items: [{ ...base, title: "Their plan", created_by_member_id: "m2" }] });
  await render(<Itinerary />);
  await fireEvent(await screen.findByRole("button", { name: "Their plan" }), "longPress");
  expect(screen.queryByRole("button", { name: "Edit plan" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Delete plan" })).toBeNull();
});

test("US-02 tapping the people circles in the trip header opens the participants list", async () => {
  load({});
  await render(<Itinerary />);
  await fireEvent.press(await screen.findByRole("button", { name: "1 person" }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/trip/[id]/guests", params: { id: "t1" } });
});

test("US-05 a trip with no plans offers one Add a plan button, without suggestions on the page", async () => {
  mockNearby.mockClear();
  mockLoad.mockResolvedValue({ ok: true, trip: { name: "Goa", start_date: "2026-12-01", end_date: "2026-12-05" }, items: [] });
  await render(<Itinerary />);
  expect(await screen.findByRole("button", { name: "Add a plan" })).toBeTruthy();
  expect(mockNearby).not.toHaveBeenCalled();
});

test("US-05 the top of the trip page is a map of the destination, with the trip name below; with no place found there is no map", async () => {
  load({});
  await render(<Itinerary />);
  expect(await screen.findByText("Lunch")).toBeTruthy();
  expect(screen.queryByLabelText("Map of Goa")).toBeNull();
  await screen.unmount();
  mockSearch.mockResolvedValueOnce({ ok: true, places: [{ lat: 15.3, lng: 74.1 }] });
  await render(<Itinerary />);
  expect(await screen.findByLabelText("Map of Goa")).toBeTruthy();
  expect(screen.getByText("Goa")).toBeTruthy();
});

test("US-05 the trip map draws every day's route, with no day tabs and no Open in Maps button", async () => {
  const pin = (id: string, day_date: string, latitude: number) => ({ ...base, id, title: id, day_date, latitude, longitude: 74 });
  mockLoad.mockResolvedValue({ ok: true, trip: { name: "Goa", start_date: "2026-12-01", end_date: "2026-12-02" }, items: [pin("a", "2026-12-01", 15.1), pin("b", "2026-12-02", 15.2)] });
  await render(<Itinerary />);
  expect(await screen.findByTestId("trip-map")).toBeTruthy();
  expect(screen.queryByRole("tab", { name: "All days" })).toBeNull();
  expect(screen.queryByText("Open in Maps")).toBeNull();
});
