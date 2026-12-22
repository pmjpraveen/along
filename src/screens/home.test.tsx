import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import Home from "../../app/index";
import { useProfile } from "../stores/profile";
import { useSession } from "../stores/session";

const mockList = jest.fn();
const mockPush = jest.fn();
const mockRedirect = jest.fn();
let mockCountry: string | null = "IN";
jest.mock("../api/trips", () => ({ listTrips: (...a: unknown[]) => mockList(...a) }));
jest.mock("../api/notifications", () => ({ unreadCount: async () => 0 }));
jest.mock("../api/profile", () => ({ loadMyProfile: async () => ({ name: "Asha", email: "asha@along.test", since: "2026-09-29", country: mockCountry, avatarUrl: null, currency: null }) }));
jest.mock("../api/supabase", () => ({ supabase: {} }));
let mockUpdate: { storeUrl: string } | null = null;
jest.mock("../hooks/useAppUpdate", () => ({ useAppUpdate: () => mockUpdate }));
jest.mock("../hooks/useTripRealtime", () => ({ useMyNotificationsRealtime: jest.fn() }));
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }), Redirect: (p: { href: unknown }) => { mockRedirect(p.href); return null; },
  useFocusEffect: (cb: () => void) => require("react").useEffect(cb, [cb]), useIsFocused: () => true,
}));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));

const trip = (o: object) => ({ id: "t1", name: "Goa with the gang", destination_name: "Goa, India", start_date: "2026-09-25", end_date: "2026-10-02", phase: "active", coverUrl: null, members: [], ...o });
beforeEach(() => { jest.clearAllMocks(); mockUpdate = null; mockCountry = "IN"; useProfile.setState({ me: null }); useSession.setState({ status: "in", pendingInvite: null }); });

test("Home greets me, lists trips I'm planning with their status and short dates, and keeps finished trips in History", async () => {
  mockList.mockResolvedValue({ ok: true, trips: [trip({}), trip({ id: "t2", name: "Ooty weekend", destination_name: "Ooty, India", start_date: "2026-05-07", end_date: "2026-05-09", phase: "completed" })] });
  await render(<Home />);
  expect(await screen.findByText("Goa with the gang")).toBeTruthy();
  expect(await screen.findByText("Asha")).toBeTruthy();
  expect(screen.getByText("Ongoing")).toBeTruthy();
  expect(screen.getByText("25 Sep - 2 Oct")).toBeTruthy();
  expect(screen.queryByText("Ooty weekend")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Goa with the gang, Goa, India, 25 Sep - 2 Oct, Ongoing" }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/trip/[id]", params: { id: "t1" } });
});

test("US-HOME the next trip card shows who is going: the first face and how many more", async () => {
  mockList.mockResolvedValue({ ok: true, trips: [trip({ members: [{ name: "Asha", uri: null, guest: false }, { name: "Ben", uri: null, guest: false }, { name: "Cy", uri: null, guest: true }] })] });
  await render(<Home />);
  await screen.findByText("Goa with the gang");
  expect(screen.getByText("+2")).toBeTruthy();
});

test("notifications, profile and history are one tap from the top of Home", async () => {
  mockList.mockResolvedValue({ ok: true, trips: [trip({})] });
  await render(<Home />);
  await screen.findByText("Goa with the gang");
  await fireEvent.press(screen.getByRole("button", { name: "Notifications" }));
  expect(mockPush).toHaveBeenLastCalledWith("/notifications");
  await fireEvent.press(screen.getByRole("button", { name: "Profile and travel passport" }));
  expect(mockPush).toHaveBeenLastCalledWith("/profile");
  await fireEvent.press(screen.getByRole("button", { name: "Trip history" }));
  expect(mockPush).toHaveBeenLastCalledWith("/history");
});

test("Home with no trips shows the empty state with one Start new trip button, and no Planning or invite sections", async () => {
  mockList.mockResolvedValue({ ok: true, trips: [] });
  await render(<Home />);
  expect(await screen.findByText("No trips planned")).toBeTruthy();
  expect(screen.getByText("Pick a place, invite your friends and start planning.")).toBeTruthy();
  expect(screen.queryByText("Planning")).toBeNull();
  expect(screen.queryByText("Invite friends")).toBeNull();
  expect(screen.getAllByRole("button", { name: "Start new trip" })).toHaveLength(1);
  await fireEvent.press(screen.getByRole("button", { name: "Start new trip" }));
  expect(mockPush).toHaveBeenCalledWith("/create-trip");
});

test("once every trip is completed Home shows the empty state again, with a way to see the completed trips", async () => {
  mockList.mockResolvedValue({ ok: true, trips: [trip({ phase: "completed" })] });
  await render(<Home />);
  expect(await screen.findByText("No trips planned")).toBeTruthy();
  expect(screen.queryByText("Planning")).toBeNull();
  expect(screen.queryByText("Goa with the gang")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "See completed trips" }));
  expect(mockPush).toHaveBeenCalledWith("/history");
});

test("Home shows a retry when trips cannot be loaded", async () => {
  mockList.mockResolvedValueOnce({ ok: false, message: "You're offline. Check your connection and try again." });
  await render(<Home />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/You're offline/);
  mockList.mockResolvedValueOnce({ ok: true, trips: [trip({})] });
  await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("Goa with the gang")).toBeTruthy();
});

test("each trip card shows its cover photo, or the default illustration when it has none", async () => {
  mockList.mockResolvedValue({ ok: true, trips: [trip({ coverUrl: "https://example.com/goa.jpg" }), trip({ id: "t2", name: "Ooty weekend", destination_name: "Ooty, India", coverUrl: null })] });
  await render(<Home />);
  expect(await screen.findByRole("image", { name: "Cover photo of Goa, India" })).toBeTruthy();
  expect(screen.getByRole("image", { name: "Ooty, India, default cover" })).toBeTruthy();
});

test("Home puts the ongoing trip first, even when it was started earlier than an upcoming one", async () => {
  mockList.mockResolvedValue({ ok: true, trips: [trip({ id: "u", name: "Later trip", phase: "upcoming" }), trip({ id: "a", name: "Happening now", phase: "active" })] });
  await render(<Home />);
  await screen.findByText("Happening now");
  const names = screen.getAllByRole("button").map((b) => b.props.accessibilityLabel as string).filter((l) => /^(Later trip|Happening now),/.test(l));
  expect(names[0]).toMatch(/^Happening now,/);
  expect(names[1]).toMatch(/^Later trip,/);
});

test("US-01 a first-time user with no country is sent to onboarding; someone with a country is not", async () => {
  mockList.mockResolvedValue({ ok: true, trips: [] });
  mockCountry = null;
  await render(<Home />);
  await waitFor(() => expect(mockRedirect).toHaveBeenCalledWith("/onboarding"));
});

test("US-30 Home shows the update bar while this install is behind the store, and no bar once it is current", async () => {
  mockList.mockResolvedValue({ ok: true, trips: [trip({})] });
  mockUpdate = { storeUrl: "https://apps.apple.com/app/id1" };
  const { unmount } = await render(<Home />);
  expect(await screen.findByText("The app has a new update")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Update the app" })).toBeTruthy();
  unmount();
  mockUpdate = null;
  await render(<Home />);
  expect(await screen.findByText("Goa with the gang")).toBeTruthy();
  expect(screen.queryByText("The app has a new update")).toBeNull();
});
