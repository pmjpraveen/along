import { fireEvent, render, screen } from "@testing-library/react-native";
import { AppError } from "./AppError";

jest.mock("expo-splash-screen", () => ({ hideAsync: jest.fn() }));

test("a screen that throws shows a plain message with Try again, not the raw error", async () => {
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  const retry = jest.fn(async () => {});
  await render(<AppError error={new Error("undefined is not a function")} retry={retry} />);
  expect(screen.getByText("Something broke")).toBeTruthy();
  expect(screen.queryByText(/undefined is not/)).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledTimes(1);
  log.mockRestore();
});
