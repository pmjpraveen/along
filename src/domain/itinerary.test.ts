import { distanceKm, groupByDay, Item, reorderDay, rescheduleDay, tripDays, validateItem } from "./itinerary";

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

describe("US-04 travel-time schedule", () => {
  const at = (id: string, start: string | null, lat: number | null, lng: number | null, end: string | null = null): Item =>
    ({ id, version: 1, title: id, type: "activity", day_date: "2026-12-02", start_time: start, end_time: end, sort_order: 0, is_outside_trip_range: false, participants: [], location_text: null, location_url: null, latitude: lat, longitude: lng, formatted_address: null });
  it("US-04 distanceKm is zero for the same point and about 111 km per degree of latitude", () => {
    expect(distanceKm({ latitude: 10, longitude: 20 }, { latitude: 10, longitude: 20 })).toBe(0);
    expect(distanceKm({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 })).toBeCloseTo(111.19, 1);
  });
  it("US-04 a plan that no longer fits is pushed to the previous plan plus travel, rounded up to 5 minutes; one that fits keeps its time", () => {
    // 0.1 degree of latitude is 11.12 km; x1.3 at 40 km/h is 21.7 -> 22 min. b at 08:10 cannot fit (08:00 + 22 = 08:22 -> 08:25); c at 10:00 fits.
    const out = rescheduleDay([at("a", "08:00:00", 0, 0), at("b", "08:10:00", 0.1, 0), at("c", "10:00:00", 0.1, 0)]);
    expect(out.map((i) => `${i.id}@${i.start_time}`)).toEqual(["b@08:25:00"]);
  });
  it("US-04 a plan with an end keeps its length, and the next one starts no earlier than that end plus travel", () => {
    const out = rescheduleDay([at("a", "08:00:00", 0, 0, "09:30:00"), at("b", "09:00:00", 0, 0, "10:00:00"), at("c", "09:50:00", 0, 0)]);
    expect(out.map((i) => `${i.id}@${i.start_time}-${i.end_time}`)).toEqual(["b@09:30:00-10:30:00", "c@10:30:00-null"]);
  });
  it("US-04 moving the first plan earlier changes nothing; moving it later pushes only what no longer fits", () => {
    expect(rescheduleDay([at("a", "07:00:00", 0, 0), at("b", "09:00:00", 0, 0)])).toEqual([]);
    expect(rescheduleDay([at("a", "09:00:00", 0, 0), at("b", "09:10:00", 0.1, 0), at("c", "12:00:00", 0, 0)]).map((i) => `${i.id}@${i.start_time}`)).toEqual(["b@09:25:00"]);
  });
  it("US-04 plans without coordinates add no travel, untimed plans are left alone, an already-correct day changes nothing", () => {
    expect(rescheduleDay([at("a", "08:00:00", null, null, "09:00:00"), at("u", null, 5, 5), at("b", "08:30:00", null, null)]).map((i) => `${i.id}@${i.start_time}`)).toEqual(["b@09:00:00"]);
    expect(rescheduleDay([at("a", "08:00:00", 0, 0), at("b", "09:00:00", 0, 0)])).toEqual([]);
  });
  it("US-04 nothing is pushed past 23:55", () => {
    expect(rescheduleDay([at("a", "22:30:00", 0, 0, "23:30:00"), at("b", "23:00:00", 0, 0)]).find((i) => i.id === "b")!.start_time).toBe("23:30:00");
    expect(rescheduleDay([at("a", "23:30:00", 0, 0, "23:58:00"), at("b", "23:50:00", 0, 0)]).find((i) => i.id === "b")!.start_time).toBe("23:55:00");
  });
});
