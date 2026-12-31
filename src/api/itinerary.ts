import { groupByDay, rescheduleDay, type Item, type ItemType } from "../domain/itinerary";
import type { ResolvedLocation } from "./location";
import { supabase } from "./supabase";

const OFFLINE = "You're offline. Check your connection and try again.";
const isOffline = (m: string) => /network|fetch/i.test(m);

export type TripDates = { name: string; start_date: string; end_date: string };
export type ItineraryResult = { ok: true; trip: TripDates; items: Item[] } | { ok: false; message: string };
export type CreateItemInput = { tripId: string; title: string; type: ItemType; day: string; startTime: string | null; participantIds: string[]; location?: ResolvedLocation; description?: string };
export type CreateItemResult = { ok: true; id?: string } | { ok: false; message: string };

export async function loadItinerary(tripId: string): Promise<ItineraryResult> {
  try {
    const [trip, items, people, names] = await Promise.all([
      supabase.from("trips").select("name, start_date, end_date").eq("id", tripId).single(),
      supabase.from("itinerary_items_flagged")
        .select("id, version, created_by_member_id, title, type, day_date, start_time, end_time, sort_order, is_outside_trip_range, location_text, location_url, latitude, longitude, formatted_address, description").eq("trip_id", tripId),
      supabase.from("itinerary_participants").select("itinerary_item_id, trip_member_id").eq("trip_id", tripId),
      supabase.from("trip_members").select("id, display_name").eq("trip_id", tripId),
    ]);
    const err = trip.error ?? items.error ?? people.error ?? names.error;
    if (err) return { ok: false, message: isOffline(err.message) ? OFFLINE : "Couldn't load the itinerary. Try again." };
    const nameOf = new Map((names.data ?? []).map((m) => [m.id as string, m.display_name as string]));
    const who = new Map<string, string[]>();
    for (const p of people.data ?? []) {
      who.set(p.itinerary_item_id, [...(who.get(p.itinerary_item_id) ?? []), nameOf.get(p.trip_member_id) ?? "Someone"]);
    }
    const withPeople = (items.data ?? []).map((i) => ({ ...i, latitude: i.latitude === null ? null : Number(i.latitude), longitude: i.longitude === null ? null : Number(i.longitude), participants: who.get(i.id) ?? [] })) as Item[];
    return { ok: true, trip: trip.data as TripDates, items: withPeople };
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

export type UpdateItemInput = { id: string; version: number; title: string; day: string; startTime: string | null; location?: ResolvedLocation; description?: string };
export type UpdateItemResult = { ok: true } | { ok: false; message: string; stale?: true };

// Replaces the plan's title, day, time, place and message. Sends the version the person saw; the server rejects the edit if someone changed it since.
export async function updateItem(i: UpdateItemInput): Promise<UpdateItemResult> {
  try {
    const { error } = await supabase.rpc("update_itinerary_item", {
      p_item: i.id, p_version: i.version, p_title: i.title, p_day_date: i.day, p_start_time: i.startTime,
      p_location_text: i.location?.text || null, p_location_url: i.location?.url ?? null,
      p_latitude: i.location?.place?.lat ?? null, p_longitude: i.location?.place?.lng ?? null,
      p_formatted_address: i.location?.place?.name ?? null, p_description: i.description?.trim() || null,
    });
    if (!error) return { ok: true };
    if (isOffline(error.message)) return { ok: false, message: OFFLINE };
    if (error.message === "stale_version") return { ok: false, stale: true, message: "Someone else just changed this plan. Go back to see the latest, then edit again." };
    return { ok: false, message: error.code === "42501" ? "Only the person who added this plan or the trip owner can edit it." : "Couldn't save your changes. Try again." };
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

export async function createItem(i: CreateItemInput): Promise<CreateItemResult> {
  try {
    const { data, error } = await supabase.rpc("create_itinerary_item", {
      p_trip: i.tripId, p_title: i.title, p_type: i.type, p_day_date: i.day, p_start_time: i.startTime, p_participant_member_ids: i.participantIds,
      p_location_text: i.location?.text || null, p_location_url: i.location?.url ?? null,
      p_latitude: i.location?.place?.lat ?? null, p_longitude: i.location?.place?.lng ?? null,
      p_formatted_address: i.location?.place?.name ?? null, p_description: i.description?.trim() || null,
    });
    if (!error) return { ok: true, id: (data as { id?: string } | null)?.id };   // the new row, so it can be undone
    return { ok: false, message: isOffline(error.message) ? OFFLINE : "Couldn't save the item. Try again." };
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

export type MoveResult = { ok: true } | { ok: false; message: string; stale?: true };

// Sends the version the user saw; the server rejects the move if someone edited the item since.
export async function moveItem(itemId: string, day: string, version: number): Promise<MoveResult> {
  try {
    const { error } = await supabase.rpc("move_itinerary_item", { p_item: itemId, p_day_date: day, p_version: version });
    if (!error) return { ok: true };
    if (isOffline(error.message)) return { ok: false, message: OFFLINE };
    if (error.message === "stale_version") return { ok: false, stale: true, message: "Someone else just changed this item. It's been refreshed. Try again." };
    return { ok: false, message: error.code === "42501" ? "Only the creator or the trip owner can move this item." : "Couldn't move the item. Try again." };
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

// Saves one day's new order. The server hands the day's time slots to the plans in this order, and refuses a list that is not the day's plans right now.
export async function reorderDay(tripId: string, day: string, ids: string[]): Promise<MoveResult> {
  try {
    const { error } = await supabase.rpc("reorder_itinerary_day", { p_trip: tripId, p_day: day, p_ids: ids });
    if (!error) return { ok: true };
    if (isOffline(error.message)) return { ok: false, message: OFFLINE };
    if (error.message === "stale_order") return { ok: false, stale: true, message: "The plans on this day just changed. It's been refreshed. Try again." };
    return { ok: false, message: error.code === "42501" ? "Only the person who added a plan or the trip owner can move it." : "Couldn't rearrange the plans. Try again." };
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

export type DeleteItemResult = { ok: true } | { ok: false; message: string };

// Deletes a plan. The person who added it or the trip owner can; the server refuses anyone else.
export async function deleteItem(itemId: string): Promise<DeleteItemResult> {
  try {
    const { error } = await supabase.rpc("delete_itinerary_item", { p_item: itemId });
    if (!error) return { ok: true };
    if (isOffline(error.message)) return { ok: false, message: OFFLINE };
    if (error.code === "P0002") return { ok: true };   // already gone
    return { ok: false, message: error.code === "42501" ? "Only the person who added this plan or the trip owner can delete it." : "Couldn't delete the plan. Try again." };
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

// Brings back a plan that was just deleted (the Undo on the "Plan deleted" toast).
export async function restoreItem(itemId: string): Promise<DeleteItemResult> {
  try {
    const { error } = await supabase.rpc("restore_itinerary_item", { p_item: itemId });
    if (!error) return { ok: true };
    return { ok: false, message: isOffline(error.message) ? OFFLINE : "Couldn't bring the plan back. Try again." };
  } catch {
    return { ok: false, message: OFFLINE };
  }
}

// After the day's first timed plan was edited (pass its id as `firstId`) or the day was rearranged (leave it out), shifts the later timed plans
// to follow it by distance. Reads the day fresh, so it works on the saved state; a failure leaves the saved times as they are.
export async function cascadeDayTimes(tripId: string, day: string, firstId?: string): Promise<{ ok: boolean; changed: number }> {
  try {
    const loaded = await loadItinerary(tripId);
    if (!loaded.ok) return { ok: false, changed: 0 };
    const dayItems = loaded.items.filter((i) => i.day_date === day);
    if (firstId && groupByDay(dayItems)[0]?.items.find((i) => i.start_time)?.id !== firstId) return { ok: true, changed: 0 };
    const changed = rescheduleDay(dayItems);
    if (!changed.length) return { ok: true, changed: 0 };
    const { error } = await supabase.rpc("apply_itinerary_times", {
      p_trip: tripId, p_day: day, p_times: changed.map((i) => ({ id: i.id, version: i.version, start: i.start_time, end: i.end_time })),
    });
    return error ? { ok: false, changed: 0 } : { ok: true, changed: changed.length };
  } catch {
    return { ok: false, changed: 0 };
  }
}
