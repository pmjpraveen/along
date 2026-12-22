import { groupByDay, Item, reorderDay, tripDays, validateItem } from "./itinerary";

test("tripDays lists every trip day including empty ones, plus days with items outside the range, ascending and without duplicates", () => {
  expect(tripDays("2026-12-01", "2026-12-03")).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
  expect(tripDays("2026-12-01", "2026-12-02", ["2026-12-02", "2026-11-30"])).toEqual(["2026-11-30", "2026-12-01", "2026-12-02"]);
  expect(tripDays("2026-02-27", "2026-03-02")).toHaveLength(4);
  expect(tripDays("", "", ["2026-12-05"])).toEqual(["2026-12-05"]);
});

const item = (o: Partial<Item>): Item => ({
  id: "i", version: 1, title: "x", type: "activity", day_date: "2026-12-02", start_time: null, end_time: null, sort_order: 0, is_outside_trip_range: false, participants: [], location_text: null, location_url: null, latitude: null, longitude: null, formatted_address: null, ...o,
});

test("US-03 items appear under the correct date, days ascending", () => {
  const days = groupByDay([item({ id: "b", day_date: "2026-12-03" }), item({ id: "a", day_date: "2026-12-02" })]);
  expect(days.map((d) => d.date)).toEqual(["2026-12-02", "2026-12-03"]);
  expect(days[1].items.map((i) => i.id)).toEqual(["b"]);
});

test("US-03 timed items come first by time, then untimed in manual order", () => {
  const [day] = groupByDay([
    item({ id: "u2", sort_order: 1 }), item({ id: "late", start_time: "19:30:00" }),
    item({ id: "u1", sort_order: 0 }), item({ id: "early", start_time: "09:00:00" }),
  ]);
  expect(day.items.map((i) => i.id)).toEqual(["early", "late", "u1", "u2"]);
});

test("US-03 an item outside the trip dates still groups on its own date", () => {
  expect(groupByDay([item({ day_date: "2026-11-30", is_outside_trip_range: true })])[0].date).toBe("2026-11-30");
});

test("US-03 title and date are required", () => {
  expect(validateItem({ title: " ", day: "" })).toEqual({ title: "Give this a title.", day: "Pick a date." });
  expect(validateItem({ title: "Beach", day: "2026-12-02" })).toEqual({});
});

test("US-04 rearranging a day hands its time slots to the plans in the new order", () => {
  const it = (id: string, start: string | null, sort: number): Item => ({ id, version: 1, title: id, type: "activity", day_date: "2026-12-02", start_time: start, end_time: null, sort_order: sort, is_outside_trip_range: false, participants: [], location_text: null, location_url: null, latitude: null, longitude: null, formatted_address: null });
  const other = { ...it("z", "09:00", 0), day_date: "2026-12-03" };
  const out = reorderDay([it("a", "08:00", 0), it("b", "10:00", 1), it("c", null, 2), other], ["c", "a", "b"]);
  const day = groupByDay(out.filter((i) => i.day_date === "2026-12-02")).flatMap((d) => d.items);
  expect(day.map((i) => `${i.id}@${i.start_time}`)).toEqual(["c@08:00", "a@10:00", "b@null"]);
  expect(out.find((i) => i.id === "z")).toEqual(other);
});
