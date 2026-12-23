import { supabase } from "./supabase";
import { cascadeDayTimes, createItem, deleteItem, moveItem, reorderDay, updateItem } from "./itinerary";

const mockRpc = jest.fn();
jest.mock("./supabase", () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a) } }));
beforeEach(() => mockRpc.mockReset());

test("US-03 sends the item to the RPC", async () => {
  mockRpc.mockResolvedValue({ error: null });
  expect(await createItem({ tripId: "t1", title: "Beach", type: "activity", day: "2026-12-02", startTime: "09:00", participantIds: ["m1"] })).toEqual({ ok: true });
  expect(mockRpc).toHaveBeenCalledWith("create_itinerary_item",
    { p_trip: "t1", p_title: "Beach", p_type: "activity", p_day_date: "2026-12-02", p_start_time: "09:00", p_participant_member_ids: ["m1"],
      p_location_text: null, p_location_url: null, p_latitude: null, p_longitude: null, p_formatted_address: null, p_description: null });
});

test("US-03 a failed save returns a message", async () => {
  mockRpc.mockResolvedValue({ error: { message: "boom" } });
  expect(await createItem({ tripId: "t1", title: "Beach", type: "activity", day: "2026-12-02", startTime: null, participantIds: [] }))
    .toEqual({ ok: false, message: "Couldn't save the item. Try again." });
});

test("3.3 a resolved place is sent with its raw text; plain text sends no coordinates", async () => {
  mockRpc.mockResolvedValue({ error: null });
  const base = { tripId: "t1", title: "Dinner", type: "restaurant" as const, day: "2026-12-02", startTime: null, participantIds: [] };
  await createItem({ ...base, location: { text: "https://maps.app.goo.gl/a", url: "https://maps.app.goo.gl/a", place: { lat: 1, lng: 2, name: "Spot" } } });
  expect(mockRpc.mock.calls[0][1]).toMatchObject({ p_location_text: "https://maps.app.goo.gl/a", p_latitude: 1, p_longitude: 2, p_formatted_address: "Spot" });
  await createItem({ ...base, location: { text: "Fish Curry Place", url: null, place: null } });
  expect(mockRpc.mock.calls[1][1]).toMatchObject({ p_location_text: "Fish Curry Place", p_location_url: null, p_latitude: null });
});

test("3.5 moving sends the version the user saw", async () => {
  mockRpc.mockResolvedValue({ error: null });
  expect(await moveItem("i1", "2026-12-03", 4)).toEqual({ ok: true });
  expect(mockRpc).toHaveBeenCalledWith("move_itinerary_item", { p_item: "i1", p_day_date: "2026-12-03", p_version: 4 });
});

test("3.5 a stale version and a non-creator get distinct messages", async () => {
  mockRpc.mockResolvedValue({ error: { message: "stale_version" } });
  const stale = await moveItem("i1", "2026-12-03", 1);
  expect(stale.ok === false && stale.stale).toBe(true);
  mockRpc.mockResolvedValue({ error: { code: "42501", message: "x" } });
  const denied = await moveItem("i1", "2026-12-03", 1);
  expect(denied.ok === false && denied.message).toMatch(/creator or the trip owner/);
});

test("a plan's message is sent trimmed, and none is sent when blank", async () => {
  mockRpc.mockResolvedValue({ error: null });
  await createItem({ tripId: "t1", title: "Beach", type: "activity", day: "2026-12-02", startTime: null, participantIds: [], description: "  Bring sunscreen " });
  expect(mockRpc.mock.calls[0][1]).toMatchObject({ p_description: "Bring sunscreen" });
  await createItem({ tripId: "t1", title: "Beach", type: "activity", day: "2026-12-02", startTime: null, participantIds: [], description: "   " });
  expect(mockRpc.mock.calls[1][1]).toMatchObject({ p_description: null });
});

test("deleting a plan sends the id, treats an already-deleted plan as done, and explains a refusal", async () => {
  mockRpc.mockResolvedValueOnce({ error: null });
  expect(await deleteItem("i1")).toEqual({ ok: true });
  expect(mockRpc).toHaveBeenCalledWith("delete_itinerary_item", { p_item: "i1" });
  mockRpc.mockResolvedValueOnce({ error: { message: "item not found", code: "P0002" } });
  expect(await deleteItem("i1")).toEqual({ ok: true });
  mockRpc.mockResolvedValueOnce({ error: { message: "x", code: "42501" } });
  expect(await deleteItem("i1")).toEqual({ ok: false, message: "Only the person who added this plan or the trip owner can delete it." });
});

test("US-03 editing a plan sends every field with the version, and clearing the place and message sends nulls", async () => {
  mockRpc.mockResolvedValue({ error: null });
  expect(await updateItem({ id: "i1", version: 2, title: " Beach ", day: "2026-12-03", startTime: "10:00", description: "  note " })).toEqual({ ok: true });
  expect(mockRpc).toHaveBeenCalledWith("update_itinerary_item", { p_item: "i1", p_version: 2, p_title: " Beach ", p_day_date: "2026-12-03", p_start_time: "10:00",
    p_location_text: null, p_location_url: null, p_latitude: null, p_longitude: null, p_formatted_address: null, p_description: "note" });
});

test("US-03 a stale edit is flagged, a refused edit says who can edit, and being offline says so", async () => {
  mockRpc.mockResolvedValueOnce({ error: { message: "stale_version", code: "P0001" } });
  expect(await updateItem({ id: "i1", version: 1, title: "x", day: "2026-12-03", startTime: null })).toMatchObject({ ok: false, stale: true });
  mockRpc.mockResolvedValueOnce({ error: { message: "nope", code: "42501" } });
  expect(await updateItem({ id: "i1", version: 1, title: "x", day: "2026-12-03", startTime: null })).toEqual({ ok: false, message: "Only the person who added this plan or the trip owner can edit it." });
  mockRpc.mockRejectedValueOnce(new Error("network"));
  expect(await updateItem({ id: "i1", version: 1, title: "x", day: "2026-12-03", startTime: null })).toMatchObject({ ok: false });
});

test("US-04 rearranging sends the day's plans in the new order, and a stale list is reported", async () => {
  mockRpc.mockResolvedValue({ error: null });
  expect(await reorderDay("t1", "2026-12-02", ["b", "a"])).toEqual({ ok: true });
  expect(mockRpc).toHaveBeenCalledWith("reorder_itinerary_day", { p_trip: "t1", p_day: "2026-12-02", p_ids: ["b", "a"] });
  mockRpc.mockResolvedValue({ error: { message: "stale_order", code: "P0001" } });
  expect(await reorderDay("t1", "2026-12-02", ["b"])).toMatchObject({ ok: false, stale: true });
});

describe("US-04 cascadeDayTimes", () => {
  it("US-04 sends the later plans' new times with the versions it read", async () => {
    const row = (id: string, t: string, lat: number) => ({ id, version: 3, title: id, type: "activity", day_date: "2026-12-02", start_time: t, end_time: null, sort_order: 0, latitude: lat, longitude: 0 });
    const from = jest.fn((table: string) => ({
      select: () => table === "itinerary_items_flagged" ? { eq: () => Promise.resolve({ data: [row("a", "08:00:00", 0), row("b", "08:10:00", 0.1)], error: null }) }
        : table === "trips" ? { eq: () => ({ single: () => Promise.resolve({ data: { name: "x", start_date: "2026-12-01", end_date: "2026-12-05" }, error: null }) }) }
        : { eq: () => Promise.resolve({ data: [], error: null }) },
    }));
    mockRpc.mockResolvedValue({ error: null });
    const rpc = mockRpc;
    (supabase as any).from = from;
    expect(await cascadeDayTimes("t1", "2026-12-02", "a")).toEqual({ ok: true, changed: 1 });
    expect(rpc).toHaveBeenCalledWith("apply_itinerary_times", { p_trip: "t1", p_day: "2026-12-02", p_times: [{ id: "b", version: 3, start: "08:25:00", end: null }] });
    rpc.mockClear();
    expect(await cascadeDayTimes("t1", "2026-12-02", "b")).toEqual({ ok: true, changed: 0 });   // not the day's first plan: nothing moves
    expect(rpc).not.toHaveBeenCalled();
  });
});
