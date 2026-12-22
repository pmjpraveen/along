import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import { UpdateSheet } from "./UpdateSheet";

test("US-30 the sheet says an update is required and Download update opens the store page", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true as never);
  await render(<UpdateSheet storeUrl="https://apps.apple.com/app/id1" />);
  expect(screen.getByText("Update required")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Download update" }));
  expect(open).toHaveBeenCalledWith("https://apps.apple.com/app/id1");
});

test("US-30 the cross puts the sheet away without opening the store", async () => {
  const open = jest.spyOn(Linking, "openURL").mockClear();
  await render(<UpdateSheet storeUrl="https://play.google.com/store/apps/details?id=x" />);
  await fireEvent.press(screen.getAllByRole("button", { name: "Not now" })[1]);
  expect(screen.queryByText("Update required")).toBeNull();
  expect(open).not.toHaveBeenCalled();
});
