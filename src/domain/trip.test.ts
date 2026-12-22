import { nextUpFirst, tripCountdown, dayHeading, time12, compactDate, formatDate, CARD_COLORS, formatRange, ongoingFirst, toIso, validateTrip } from "./trip";

const ok = { name: "Goa", destination: "Goa, India", start: "2026-12-01", end: "2026-12-05" };

test("US-01 valid name and dates pass", () => expect(validateTrip(ok)).toEqual({}));
test("US-01 blank name is rejected", () => expect(validateTrip({ ...ok, name: "  " }).name).toBeTruthy());
test("US-01 end before start is rejected", () => expect(validateTrip({ ...ok, end: "2026-11-30" }).end).toMatch(/before/));
test("US-01 same-day trip is allowed", () => expect(validateTrip({ ...ok, end: ok.start })).toEqual({}));
test("US-01 impossible dates are rejected", () => {
  expect(validateTrip({ ...ok, start: "2026-02-30" }).start).toBeTruthy();
  expect(validateTrip({ ...ok, end: "soon" }).end).toBeTruthy();
});

test("US-01 dates display as DD-MM-YYYY and convert from a local Date", () => {
  expect(formatDate("2026-12-05")).toBe("5 Dec");
  expect(formatDate("")).toBe("");
  expect(toIso(new Date(2026, 11, 5))).toBe("2026-12-05");
});
test("US-01 unset dates ask for a pick", () => expect(validateTrip({ ...ok, start: "" }).start).toBe("Pick a start date."));

test("formatRange shows day and month without leading zeros, and nothing when a date is missing", () => {
  expect(formatRange("2026-11-23", "2026-11-28")).toBe("23 Nov - 28 Nov");
  expect(formatRange("2026-09-05", "2026-10-02")).toBe("5 Sep - 2 Oct");
  expect(formatRange("", "2026-10-02")).toBe("");
});

test("validateTrip rejects a start date before today when today is given, and allows today itself", () => {
  const d = { name: "Goa", destination: "Goa", start: "2026-09-28", end: "2026-10-02" };
  expect(validateTrip(d, "2026-09-29").start).toBe("Start date can't be in the past.");
  expect(validateTrip({ ...d, start: "2026-09-29" }, "2026-09-29").start).toBeUndefined();
  expect(validateTrip(d).start).toBeUndefined();
});

test("compactDate writes day, month and year the way a passport's machine-readable lines do", () => {
  expect(compactDate("2026-09-08")).toBe("08SEP26");
  expect(compactDate("2025-12-31")).toBe("31DEC25");
  expect(compactDate("")).toBe("");
});

describe("ongoingFirst", () => {
  const t = (id: string, phase: string) => ({ id, phase });
  test("an ongoing trip comes first, however late it appears", () => {
    expect(ongoingFirst([t("a", "upcoming"), t("b", "draft"), t("c", "active")]).map((x) => x.id)).toEqual(["c", "a", "b"]);
  });
  test("several ongoing trips stay in their order, then the rest in theirs", () => {
    expect(ongoingFirst([t("a", "upcoming"), t("b", "active"), t("c", "upcoming"), t("d", "active")]).map((x) => x.id)).toEqual(["b", "d", "a", "c"]);
  });
  test("with no ongoing trip nothing moves, and the input is not changed", () => {
    const input = [t("a", "upcoming"), t("b", "draft")];
    expect(ongoingFirst(input)).toEqual(input);
    expect(input.map((x) => x.id)).toEqual(["a", "b"]);
  });
});

test("there are six card colours, each a distinct hex colour", () => {
  expect(CARD_COLORS).toHaveLength(6);
  expect(new Set(CARD_COLORS).size).toBe(6);
  for (const c of CARD_COLORS) expect(c).toMatch(/^#[0-9a-f]{6}$/);
});

test("dayHeading gives the ordinal day, short month and weekday", () => {
  expect(dayHeading("2026-12-24")).toBe("24th Dec, Thursday");
  expect(dayHeading("2026-12-01")).toBe("1st Dec, Tuesday");
  expect(dayHeading("2026-12-22")).toBe("22nd Dec, Tuesday");
  expect(dayHeading("2026-12-23")).toBe("23rd Dec, Wednesday");
  expect(dayHeading("2026-12-11")).toBe("11th Dec, Friday");
  expect(dayHeading("")).toBe("");
});

test("time12 shows a 12-hour clock with AM and PM, noon and midnight included", () => {
  expect(time12("06:20:00")).toBe("6:20 AM");
  expect(time12("12:30")).toBe("12:30 PM");
  expect(time12("00:05")).toBe("12:05 AM");
  expect(time12("23:59:00")).toBe("11:59 PM");
});

test("US-HOME a Home card says how far off the trip is, or which day it is on", () => {
  expect(tripCountdown("2026-12-24", "2026-12-26", "upcoming", "2026-12-22")).toBe("Starts in 2 days");
  expect(tripCountdown("2026-12-24", "2026-12-26", "upcoming", "2026-12-23")).toBe("Starts tomorrow");
  expect(tripCountdown("2026-12-24", "2026-12-26", "active", "2026-12-25")).toBe("Day 2 of 3");
  expect(tripCountdown("2026-12-24", "2026-12-26", "upcoming", "2026-12-24")).toBe("Day 1 of 3");
  expect(tripCountdown("2026-12-24", "2026-12-26", "draft", "2026-12-20")).toBe("Draft");
});

test("US-HOME the trip happening now comes first, then the soonest start", () => {
  const ids = nextUpFirst([{ id: "c", phase: "upcoming", start_date: "2027-02-01" }, { id: "b", phase: "upcoming", start_date: "2026-12-24" }, { id: "a", phase: "active", start_date: "2026-12-20" }]).map((t) => t.id);
  expect(ids).toEqual(["a", "b", "c"]);
  expect(tripCountdown("2026-12-20", "2026-12-21", "active", "2026-12-25")).toBe("Ongoing");
});
