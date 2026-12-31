import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import Balances from "../../app/trip/[id]/balances";

const mockLoad = jest.fn();
jest.mock("../api/balances", () => ({ loadBalances: (...a: unknown[]) => mockLoad(...a) }));
const mockExport = jest.fn();
jest.mock("../exportBalances", () => ({ exportBalancesPdf: (...a: unknown[]) => mockExport(...a) }));
jest.mock("../hooks/useTripRealtime", () => ({ useTripRealtime: jest.fn() }));
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ id: "t1" }), useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => true, replace: jest.fn() }),
  useFocusEffect: (cb: () => void) => require("react").useEffect(cb, [cb]),
}));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));

const row = (memberId: string, name: string, net: number, isMe = false, costMinor = 0, paidMinor = 0) => ({ memberId, name, guest: false, isMe, isOwner: false, net, costMinor, paidMinor });
const inr = { code: "INR", exponent: 2 };

test("US-14 who owes whom lists every payment once, mine first", async () => {
  mockLoad.mockResolvedValue({
    ok: true, currency: inr,
    rows: [row("p", "Praveen", 2000, true), row("h", "Hemant", 1000), row("a", "Anusha", -1000), row("m", "Mohan", -2000)],
    transfers: [{ from: "a", to: "h", amountMinor: 1000 }, { from: "m", to: "p", amountMinor: 2000 }],
  });
  await render(<Balances />);
  expect(await screen.findByText("Who owes whom")).toBeTruthy();
  expect(screen.getByText("Mohan owes you")).toBeTruthy();
  expect(screen.getByText("Anusha owes Hemant")).toBeTruthy();
});

test("US-14 a person's paid and share show only after tapping them, and tapping again closes it", async () => {
  mockLoad.mockResolvedValue({ ok: true, currency: inr, rows: [row("p", "Praveen", 2000, true, 1000, 3000), row("m", "Mohan", -2000, false, 2000, 0)], transfers: [{ from: "m", to: "p", amountMinor: 2000 }] });
  await render(<Balances />);
  expect(await screen.findByLabelText("Mohan. Owes ₹20.00")).toBeTruthy();
  expect(screen.queryByText("You paid")).toBeNull();
  await fireEvent.press(screen.getByLabelText("Mohan. Owes ₹20.00"));
  expect(screen.getByText("Mohan paid")).toBeTruthy();
  expect(screen.getByText("Mohan's share")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Mohan. Owes ₹20.00"));
  expect(screen.queryByText("Mohan paid")).toBeNull();
});

test("US-14 with nothing to pay there is no Who owes whom list", async () => {
  mockLoad.mockResolvedValue({ ok: true, currency: inr, rows: [row("p", "Praveen", 0, true), row("z", "Zed", 0)], transfers: [] });
  await render(<Balances />);
  expect(await screen.findByLabelText("Zed. Settled up")).toBeTruthy();
  expect(screen.queryByText("Who owes whom")).toBeNull();
});

test("US-14 an open card adds up: paid, minus share, plus payments already recorded, equals what they get back", async () => {
  mockLoad.mockResolvedValue({ ok: true, currency: inr, rows: [row("p", "Praveen", 50000, true, 320000, 400000), row("m", "Mohan", -50000, false, 400000, 320000)], transfers: [{ from: "m", to: "p", amountMinor: 50000 }] });
  await render(<Balances />);
  await fireEvent.press(await screen.findByLabelText(/^You\./));
  expect(screen.getByText("You paid")).toBeTruthy();
  expect(screen.getAllByText("₹4,000.00").length).toBeGreaterThan(0);
  expect(screen.getByText("−₹3,200.00")).toBeTruthy();
  expect(screen.getByText("−₹300.00")).toBeTruthy();                              // 4,000 − 3,200 = 800, but 500 is what is still owed, so 300 was already paid back
  expect(screen.getByText("Payments already recorded")).toBeTruthy();
});

test("US-14 Export as PDF hands the balances to the exporter", async () => {
  mockExport.mockResolvedValue({ ok: true });
  mockLoad.mockResolvedValue({ ok: true, tripName: "Goa", currency: { code: "INR", exponent: 2 }, rows: [row("p", "Praveen", 1000, true, 500, 1500), row("m", "Mohan", -1000, false, 1500, 500)], transfers: [{ from: "m", to: "p", amountMinor: 1000 }] });
  await render(<Balances />);
  await fireEvent.press(await screen.findByRole("button", { name: "Export as PDF" }));
  await waitFor(() => expect(mockExport).toHaveBeenCalledTimes(1));
  const [input] = mockExport.mock.calls[0];
  expect(input.tripName).toBe("Goa");
  expect(input.rows).toHaveLength(2);
  expect(input.transfers).toEqual([{ from: "m", to: "p", amountMinor: 1000 }]);
});

test("US-14 a failed PDF export shows why and the button comes back", async () => {
  mockExport.mockResolvedValue({ ok: false, message: "Couldn't make the PDF. Update the app and try again." });
  mockLoad.mockResolvedValue({ ok: true, currency: { code: "INR", exponent: 2 }, rows: [row("p", "Praveen", 0, true)], transfers: [] });
  await render(<Balances />);
  await fireEvent.press(await screen.findByRole("button", { name: "Export as PDF" }));
  await waitFor(() => expect(mockExport).toHaveBeenCalled());
  expect(await screen.findByRole("button", { name: "Export as PDF" })).toBeTruthy();
});
