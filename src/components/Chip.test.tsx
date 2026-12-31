import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { color } from "../theme/tokens";
import { Chip } from "./Chip";

const mockSelect = jest.fn();
jest.mock("../haptics", () => ({ haptic: { select: () => mockSelect() } }));

const flat = (n: { props: { style?: unknown } }) => StyleSheet.flatten(n.props.style as never) as Record<string, unknown>;

test("a chip is a 32pt pill: selected #0f0f0f with a white label, unselected white with a thin outline", async () => {
  await render(<><Chip role="tab" label="Day 1" selected onPress={jest.fn()} /><Chip role="tab" label="Day 2" selected={false} onPress={jest.fn()} /></>);
  expect(flat(screen.getByRole("tab", { name: "Day 1" }))).toMatchObject({ height: 32, borderRadius: 9999, backgroundColor: "#0f0f0f" });
  expect(flat(screen.getByText("Day 1"))).toMatchObject({ color: color.paper });
  expect(flat(screen.getByRole("tab", { name: "Day 2" }))).toMatchObject({ height: 32, backgroundColor: color.paper, borderWidth: 1, borderColor: color.outline });
  expect(flat(screen.getByText("Day 2"))).toMatchObject({ color: color.obsidian });
  expect(screen.getByRole("tab", { name: "Day 1" }).props.accessibilityState).toMatchObject({ selected: true });
});

test("pressing a chip calls it once, and a radio chip carries the radio role", async () => {
  const onPress = jest.fn();
  await render(<Chip role="radio" label="Equally" selected={false} onPress={onPress} />);
  await fireEvent.press(screen.getByRole("radio", { name: "Equally" }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("choosing a different chip ticks under the finger once; pressing the chosen one does not", async () => {
  mockSelect.mockClear();
  await render(<><Chip role="tab" label="Day 1" selected onPress={jest.fn()} /><Chip role="tab" label="Day 2" selected={false} onPress={jest.fn()} /></>);
  await fireEvent.press(screen.getByRole("tab", { name: "Day 1" }));
  expect(mockSelect).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole("tab", { name: "Day 2" }));
  expect(mockSelect).toHaveBeenCalledTimes(1);
});
