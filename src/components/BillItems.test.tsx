import { fireEvent, render, screen } from "@testing-library/react-native";
import { BillItems } from "./BillItems";

const items = ["Dosa", "Idli", "Vada", "Coffee", "Tea"].map((name) => ({ name, amountMinor: 4000 }));

test("US-OCR the form shows the first three items, opens to all of them, and can remove them", async () => {
  const clear = jest.fn();
  await render(<BillItems items={items} exponent={2} code="INR" collapsible onClear={clear} />);
  expect(screen.queryByText("Tea")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Show all 5 items" }));
  expect(screen.getByText("Tea")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Remove items" }));
  expect(clear).toHaveBeenCalled();
});

test("US-OCR the expense detail lists every item", async () => {
  await render(<BillItems items={items} exponent={2} code="INR" />);
  expect(screen.getByText("Tea")).toBeTruthy();
});
