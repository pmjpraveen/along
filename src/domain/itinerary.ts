export const ITEM_TYPES = ["activity", "place", "restaurant", "transport", "stay", "free_time", "other"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];
export const TYPE_LABEL: Record<ItemType, string> = {
  activity: "Activity", place: "Place", restaurant: "Food", transport: "Transport", stay: "Stay", free_time: "Free time", other: "Other",
};

export type Item = {
  id: string; version: number; created_by_member_id?: string; title: string; type: ItemType; day_date: string;
  start_time: string | null; end_time: string | null; sort_order: number; is_outside_trip_range: boolean; participants: string[];
  location_text: string | null; location_url: string | null; latitude: number | null; longitude: number | null; formatted_address: string | null; description?: string | null;
};
export type Day = { date: string; items: Item[] };

// Days ascending; within a day, timed items by start time, then untimed items in their manual order.
export function groupByDay(items: Item[]): Day[] {
  const byDate = new Map<string, Item[]>();
  for (const i of items) byDate.set(i.day_date, [...(byDate.get(i.day_date) ?? []), i]);
  return [...byDate.keys()].sort().map((date) => ({
    date,
    items: byDate.get(date)!.sort((a, b) =>
      a.start_time && b.start_time ? a.start_time.localeCompare(b.start_time)
      : a.start_time ? -1 : b.start_time ? 1 : a.sort_order - b.sort_order),
  }));
}

// One day rearranged (ids = every plan of that day in the wanted order). The day's time slots, in their current order with untimed ones
// last, go to the plans in the new order, so the day still reads by time. The server does the same in reorder_itinerary_day.
export function reorderDay(items: Item[], ids: string[]): Item[] {
  const want = new Set(ids);
  const day = items.filter((i) => want.has(i.id));
  const slots = groupByDay(day).flatMap((d) => d.items).map((i) => ({ start_time: i.start_time, end_time: i.end_time }));
  const next = new Map(ids.map((id, k) => [id, { ...slots[k], sort_order: k }]));
  return items.map((i) => (next.has(i.id) ? { ...i, ...next.get(i.id)! } : i));
}

// Every day of the trip (start to end, ISO dates) plus any day that has an item outside those dates, ascending, so the day chips
// cover empty days too. ponytail: a range over 90 days is cut to 90; a longer trip would need horizontal paging.
export function tripDays(start: string, end: string, extra: string[] = []): string[] {
  const days = new Set(extra);
  const [s, e] = [Date.parse(`${start}T00:00:00Z`), Date.parse(`${end}T00:00:00Z`)];
  if (!Number.isNaN(s) && !Number.isNaN(e)) {
    for (let t = s, n = 0; t <= e && n < 90; t += 86_400_000, n++) days.add(new Date(t).toISOString().slice(0, 10));
  }
  return [...days].sort();
}

export type ItemDraft ={ title: string; day: string };
export const validateItem = (d: ItemDraft): Partial<Record<keyof ItemDraft, string>> => ({
  ...(d.title.trim() ? {} : { title: "Give this a title." }),
  ...(d.day ? {} : { day: "Pick a date." }),
});

// ---- Travel-time schedule -------------------------------------------------------------------------------------------------------
// A day's timed plans are pushed later only when they no longer fit: a plan starts no earlier than the one before ends (its start, when it
// has no end) plus the time to get there, estimated from the straight-line distance (x1.3 for roads) at 40 km/h and rounded up to 5 minutes.
// A plan that already fits keeps its time, so your gaps stay. The first timed plan keeps its time. A plan without coordinates adds no travel;
// untimed plans are left alone; nothing goes past 23:55.
export const ROAD_FACTOR = 1.3, SPEED_KMH = 40, STEP_MIN = 5, LAST_MIN = 23 * 60 + 55;

export function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const rad = Math.PI / 180, dLat = (b.latitude - a.latitude) * rad, dLng = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export function travelMinutes(a: Item, b: Item): number {
  if (a.latitude == null || a.longitude == null || b.latitude == null || b.longitude == null) return 0;
  return Math.round((distanceKm({ latitude: a.latitude, longitude: a.longitude }, { latitude: b.latitude, longitude: b.longitude }) * ROAD_FACTOR / SPEED_KMH) * 60);
}

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00`;

// One day's plans (any order) with the timed ones rescheduled; returns only the plans whose times changed.
export function rescheduleDay(dayItems: Item[]): Item[] {
  const timed = groupByDay(dayItems.map((i) => ({ ...i, day_date: "d" }))).flatMap((d) => d.items).filter((i) => i.start_time);
  const changed: Item[] = [];
  let prev: Item | null = null, prevEnd = 0;
  for (const it of timed) {
    let start = toMin(it.start_time!);
    const len = it.end_time ? Math.max(0, toMin(it.end_time) - start) : null;
    if (prev) {
      const need = prevEnd + travelMinutes(prev, it);
      if (need > start) start = Math.min(LAST_MIN, Math.ceil(need / STEP_MIN) * STEP_MIN);
    }
    const end = len == null ? null : Math.min(LAST_MIN, start + len);
    const next = { ...it, start_time: toTime(start), end_time: end == null ? null : toTime(end) };
    if (next.start_time !== it.start_time || next.end_time !== it.end_time) changed.push({ ...next, day_date: dayItems[0].day_date });
    prev = next; prevEnd = end ?? start;
  }
  return changed;
}
