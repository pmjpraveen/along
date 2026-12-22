export type TripDraft = { name: string; destination: string; start: string; end: string; more?: string[] };   // more: other places on the trip, after the main destination
export type TripErrors = Partial<Record<Exclude<keyof TripDraft, "more">, string>>;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (s: string) => ISO.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

// Dates are stored as ISO (YYYY-MM-DD) and shown everywhere as "1 Oct", ranges as "1 Oct - 7 Oct".
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// "9 Oct": the short day label used on the itinerary chips and under trip tiles.
export const short = (iso: string) => (iso ? `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}` : "");
export const formatDate = short;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10 > 3 ? 0 : n % 10]}`;
// "24th Dec, Wednesday": the heading over a day's plans.
export const dayHeading = (iso: string) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${ordinal(d)} ${MONTHS[m - 1]}, ${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}`;
};
// "6:20 AM" from "06:20" or "06:20:00".
export const time12 = (hhmm: string) => {
  const h = Number(hhmm.slice(0, 2));
  return `${h % 12 === 0 ? 12 : h % 12}:${hhmm.slice(3, 5)} ${h < 12 ? "AM" : "PM"}`;
};
// "1 Oct 2026": for dates with no trip around them, like when you joined.
export const longDate = (iso: string) => (iso ? `${short(iso)} ${iso.slice(0, 4)}` : "");
// "08SEP26": the compact date used in the passport's machine-readable lines.
export const compactDate = (iso: string) => (iso ? `${iso.slice(8, 10)}${MONTHS[Number(iso.slice(5, 7)) - 1].toUpperCase()}${iso.slice(2, 4)}` : "");

// "25 Sep - 2 Oct": the compact range under a trip tile.
export const formatRange = (start: string, end: string) => (start && end ? `${short(start)} - ${short(end)}` : "");
export const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// `today` (ISO) is passed by the screen so a new trip cannot start in the past; omit it to skip that check.
export function validateTrip(d: TripDraft, today?: string): TripErrors {
  const e: TripErrors = {};
  if (!d.name.trim()) e.name = "Give your trip a name.";
  if (!d.destination.trim()) e.destination = "Where are you going?";
  if (!validDate(d.start)) e.start = "Pick a start date.";
  else if (today && d.start < today) e.start = "Start date can't be in the past.";
  if (!validDate(d.end)) e.end = "Pick an end date.";
  else if (!e.start && d.end < d.start) e.end = "End date can't be before the start date.";
  return e;
}

// Trips that are happening now come first; every other trip keeps the order it already had.
export function ongoingFirst<T extends { phase: string }>(trips: T[]): T[] {
  return [...trips.filter((t) => t.phase === "active"), ...trips.filter((t) => t.phase !== "active")];
}

// Home's order: trips happening now first, then the rest by start date, soonest first, so the first one is the "next up" trip.
export function nextUpFirst<T extends { phase: string; start_date: string }>(trips: T[]): T[] {
  return [...trips].sort((a, b) => Number(b.phase === "active") - Number(a.phase === "active") || a.start_date.localeCompare(b.start_date));
}

// The six colours a completed trip's card can take (from the design). The database gives each trip one when it is created; a trip stores its index, 0 to 5.
export const CARD_COLORS = ["#ffc091", "#e5ebff", "#ebe0d9", "#d9e0ab", "#def6ff", "#fff27b"] as const;

// The short line on a Home card: where the trip stands today (both dates and today are ISO, "2026-12-24").
export function tripCountdown(start: string, end: string, phase: string, today: string): string {
  const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
  if (phase === "draft") return "Draft";
  const until = day(start) - day(today);
  const inRange = until <= 0 && day(end) >= day(today);
  if (inRange) return `Day ${Math.round(day(today) - day(start)) + 1} of ${Math.round(day(end) - day(start)) + 1}`;
  if (phase === "active") return "Ongoing";
  if (until === 1) return "Starts tomorrow";
  if (until > 1) return `Starts in ${Math.round(until)} days`;
  return "Upcoming";
}
