import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { Alert } from "./Alert";
import { color, palette, radius } from "../theme/tokens";

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

test("a negative alert is announced as an alert and shows its message", async () => {
  await render(<Alert variant="negative">Couldn't load your trips. Try again.</Alert>);
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load your trips. Try again.");
});

test("a warning and a critical banner are announced; neutral and positive are quiet notices", async () => {
  const { rerender } = await render(<Alert variant="warning">Trip dates changed.</Alert>);
  expect(screen.getByRole("alert")).toBeTruthy();
  await rerender(<Alert variant="critical" title="Sync failed">Your expenses are saved on this phone.</Alert>);
  expect(screen.getByRole("alert")).toBeTruthy();
  await rerender(<Alert variant="positive">Payment recorded.</Alert>);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByText("Payment recorded.")).toBeTruthy();
});

test.each([["neutral", palette.blue[600], color.paper], ["positive", palette.green[600], color.paper], ["negative", color.alarmRed, color.paper], ["warning", color.warning, color.obsidian]] as const)(
  "a %s banner is a solid block in its colour", async (variant, fill, ink) => {
    await render(<Alert variant={variant} persist>Balances update live.</Alert>);
    const text = screen.getByText("Balances update live.");
    expect(flat(text)).toMatchObject({ fontSize: 14, lineHeight: 22, color: ink });
    expect(flat(text.parent!.parent!)).toMatchObject({ backgroundColor: fill, borderRadius: radius.small, padding: 16 });
  });

test("an action is a pill in a darker shade of the banner's colour", async () => {
  const onAction = jest.fn();
  await render(<Alert actionLabel="Review dates" onAction={onAction}>Some items fall outside the trip dates.</Alert>);
  const btn = screen.getByRole("button", { name: "Review dates" });
  expect(flat(btn)).toMatchObject({ backgroundColor: palette.blue[700], minHeight: 32 });
  await fireEvent.press(btn);
  expect(onAction).toHaveBeenCalledTimes(1);
});

test("dismiss is a labelled control with a 48pt touch area that calls back", async () => {
  const onDismiss = jest.fn();
  await render(<Alert onDismiss={onDismiss}>Heads up.</Alert>);
  const btn = screen.getByRole("button", { name: "Dismiss" });
  const slop = btn.props.hitSlop as number;
  expect(24 + slop * 2).toBeGreaterThanOrEqual(48);
  await fireEvent.press(btn);
  expect(onDismiss).toHaveBeenCalledTimes(1);
});

test("the critical banner is red with a bold title, the message and an action", async () => {
  const onAction = jest.fn();
  await render(<Alert variant="critical" title="Couldn't sync" actionLabel="Try again" onAction={onAction}>Your changes are saved on this phone.</Alert>);
  expect(flat(screen.getByText("Couldn't sync"))).toMatchObject({ color: color.paper, fontSize: 14 });
  expect(flat(screen.getByText("Couldn't sync").parent!.parent!)).toMatchObject({ backgroundColor: color.alarmRed });
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(onAction).toHaveBeenCalledTimes(1);
});

test("a critical banner has no dismiss control: it stays until the problem is dealt with", async () => {
  await render(<Alert variant="critical" title="Sync failed" onDismiss={jest.fn()}>Try again later.</Alert>);
  expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
});

test("without an action or dismiss there are no buttons", async () => {
  await render(<Alert>Nope.</Alert>);
  expect(screen.queryByRole("button")).toBeNull();
});

test("a failed action shows a floating banner that which counts down and closes itself after 5 seconds", async () => {
  jest.useFakeTimers();
  const onClose = jest.fn();
  const { rerender } = await render(<Alert variant="negative" onClose={onClose}>First</Alert>);
  expect(screen.getByRole("button", { name: "Dismiss" })).toBeTruthy();
  await act(async () => { jest.advanceTimersByTime(4000); });
  await rerender(<Alert variant="negative" onClose={onClose}>Second</Alert>);
  await act(async () => { jest.advanceTimersByTime(4000); });
  expect(screen.getByText("Second")).toBeTruthy();
  await act(async () => { jest.advanceTimersByTime(1000); });
  expect(screen.queryByText("Second")).toBeNull();
  expect(onClose).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});

test("Dismiss closes the error banner at once", async () => {
  const onClose = jest.fn();
  await render(<Alert variant="negative" onClose={onClose}>Couldn't save.</Alert>);
  await fireEvent.press(screen.getByRole("button", { name: "Dismiss" }));
  expect(screen.queryByText("Couldn't save.")).toBeNull();
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("an inline check stays on the page and clears after 5 seconds", async () => {
  jest.useFakeTimers();
  await render(<Alert variant="negative" inline>Choose who is sharing.</Alert>);
  await act(async () => { jest.advanceTimersByTime(5000); });
  expect(screen.queryByText("Choose who is sharing.")).toBeNull();
  jest.useRealTimers();
});

test("other alerts stay", async () => {
  jest.useFakeTimers();
  await render(<Alert variant="neutral">Stays</Alert>);
  await act(async () => { jest.advanceTimersByTime(10000); });
  expect(screen.getByText("Stays")).toBeTruthy();
  jest.useRealTimers();
});
