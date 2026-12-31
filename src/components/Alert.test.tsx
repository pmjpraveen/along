import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { Alert } from "./Alert";
import { color, radius } from "../theme/tokens";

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

test("a simple alert is a white outlined box: card radius, 16 padding, 16/24 Obsidian text", async () => {
  await render(<Alert>Balances update live.</Alert>);
  const text = flat(screen.getByText("Balances update live."));
  expect(text).toMatchObject({ fontSize: 16, lineHeight: 24, color: color.obsidian });
  const box = flat(screen.getByText("Balances update live.").parent!.parent!.parent!);
  expect(box).toMatchObject({ borderRadius: radius.card, padding: 16, backgroundColor: color.paper, borderWidth: 1, borderColor: color.outline });
});

test("with an action it becomes the card: 14/22 Charcoal text, and a small secondary-neutral button", async () => {
  const onAction = jest.fn();
  await render(<Alert actionLabel="Review dates" onAction={onAction}>Some items fall outside the trip dates.</Alert>);
  expect(flat(screen.getByText("Some items fall outside the trip dates.").parent!.parent!.parent!)).toMatchObject({ borderRadius: radius.card });
  expect(flat(screen.getByText("Some items fall outside the trip dates."))).toMatchObject({ fontSize: 14, lineHeight: 22, color: color.charcoal });
  const btn = screen.getByRole("button", { name: "Review dates" });
  expect(flat(btn)).toMatchObject({ backgroundColor: color.paper, minHeight: 30 });
  await fireEvent.press(btn);
  expect(onAction).toHaveBeenCalledTimes(1);
});

test("the action can be an underlined link instead of a button", async () => {
  await render(<Alert actionKind="link" actionLabel="Learn more" onAction={jest.fn()}>Prices are in rupees.</Alert>);
  expect(flat(screen.getByText("Learn more")).textDecorationLine).toBe("underline");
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

test("the critical banner is red with a semibold white title, white text and a white small button", async () => {
  const onAction = jest.fn();
  await render(<Alert variant="critical" title="Couldn't sync" actionLabel="Try again" onAction={onAction}>Your changes are saved on this phone.</Alert>);
  expect(flat(screen.getByText("Couldn't sync"))).toMatchObject({ color: color.paper, fontSize: 16, lineHeight: 24 });
  expect(flat(screen.getByText("Your changes are saved on this phone."))).toMatchObject({ color: color.paper, fontSize: 16 });
  const box = flat(screen.getByText("Couldn't sync").parent!.parent!.parent!);
  expect(box).toMatchObject({ backgroundColor: color.alarmRed, borderRadius: radius.card });
  const btn = screen.getByRole("button", { name: "Try again" });
  expect(flat(btn)).toMatchObject({ backgroundColor: color.paper });
  expect(flat(screen.getByText("Try again")).color).toBe(color.alarmRed);
  await fireEvent.press(btn);
  expect(onAction).toHaveBeenCalledTimes(1);
});

test("a critical banner has no dismiss control: it stays until the problem is dealt with", async () => {
  await render(<Alert variant="critical" title="Sync failed" onDismiss={jest.fn()}>Try again later.</Alert>);
  expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
});

test("without an action or dismiss there are no buttons", async () => {
  await render(<Alert variant="negative" inline>Nope.</Alert>);
  expect(screen.queryByRole("button")).toBeNull();
});

test("a failed action opens the error sheet, which counts down and closes itself after 5 seconds", async () => {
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

test("Dismiss closes the error sheet at once", async () => {
  const onClose = jest.fn();
  await render(<Alert variant="negative" onClose={onClose}>Couldn't save.</Alert>);
  await fireEvent.press(screen.getByRole("button", { name: "Dismiss" }));
  expect(screen.queryByText("Couldn't save.")).toBeNull();
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("an inline check stays on the page and clears after 5 seconds", async () => {
  jest.useFakeTimers();
  await render(<Alert variant="negative" inline>Choose who is sharing.</Alert>);
  expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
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
