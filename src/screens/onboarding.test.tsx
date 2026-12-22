import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import Onboarding from "../../app/onboarding";
import { useProfile } from "../stores/profile";

const mockReplace = jest.fn();
const mockName = jest.fn();
const mockCountry = jest.fn();
const mockCurrency = jest.fn();
jest.mock("../api/profile", () => ({
  listCurrencies: async () => [{ code: "USD", name: "US dollar" }],
  loadMyProfile: async () => null,
  setMyName: (n: string) => mockName(n),
  setMyCountry: (c: string) => mockCountry(c),
  setMyCurrency: (c: string) => mockCurrency(c),
}));
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));

beforeEach(() => {
  jest.clearAllMocks();
  mockName.mockResolvedValue({ ok: true }); mockCountry.mockResolvedValue({ ok: true }); mockCurrency.mockResolvedValue({ ok: true });
  useProfile.setState({ me: { name: "", email: "a@b.c", since: "2026-12-22", country: null, avatarUrl: null, currency: null } });
});

test("US-01 onboarding asks for a name before the country, and rejects a blank name", async () => {
  await render(<Onboarding />);
  await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  expect(await screen.findByText("Enter the name your friends know you by.")).toBeTruthy();
  expect(mockName).not.toHaveBeenCalled();
});

test("US-01 onboarding saves the name, the country and that country's currency, then opens Home", async () => {
  await render(<Onboarding />);
  await fireEvent.changeText(screen.getByLabelText("Your name"), "  Asha Rao ");
  await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  expect(await screen.findByText("Select country")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: /^Continue as/ }));
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
  expect(mockName).toHaveBeenCalledWith("Asha Rao");
  expect(mockCountry).toHaveBeenCalledTimes(1);
  expect(mockCurrency).toHaveBeenCalledWith("USD");
});

test("US-01 onboarding keeps the user on the country step with an error when saving fails", async () => {
  mockCountry.mockResolvedValue({ ok: false, message: "Couldn't save your country. Try again." });
  await render(<Onboarding />);
  await fireEvent.changeText(screen.getByLabelText("Your name"), "Asha");
  await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  await fireEvent.press(await screen.findByRole("button", { name: /^Continue as/ }));
  expect(await screen.findByText("Couldn't save your country. Try again.")).toBeTruthy();
  expect(mockReplace).not.toHaveBeenCalled();
});
