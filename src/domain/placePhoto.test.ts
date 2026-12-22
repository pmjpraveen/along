import { pickPhoto } from "./placePhoto";

const photo = (index: number, width: number, height: number) => ({ index, thumbnail: { source: `https://img/${index}.jpg`, width, height } });

test("US-01 the photo for a place is the best-ranked landscape one, else the best-ranked of any shape, else none", () => {
  expect(pickPhoto([photo(2, 1280, 700), photo(1, 600, 900), photo(3, 1280, 700)])).toBe("https://img/2.jpg");
  expect(pickPhoto([photo(2, 600, 900), photo(1, 800, 800)])).toBe("https://img/1.jpg");
  expect(pickPhoto([{ index: 1 }, { index: 2 }])).toBeNull();
  expect(pickPhoto([])).toBeNull();
});
