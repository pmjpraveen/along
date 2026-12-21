import { paintTrip } from "./paintings";

const mockInvoke = jest.fn();
jest.mock("./supabase", () => ({ supabase: { functions: { invoke: (...a: unknown[]) => mockInvoke(...a) } } }));
beforeEach(() => mockInvoke.mockReset());

test("US-17 painting a trip sends only the trip id", async () => {
  mockInvoke.mockResolvedValue({ data: { ok: true }, error: null });
  expect(await paintTrip("t1")).toEqual({ ok: true });
  expect(mockInvoke).toHaveBeenCalledWith("generate-trip-painting", { body: { tripId: "t1" } });
});

test("US-17 the daily limit, a non-owner and an offline phone each get their own message", async () => {
  mockInvoke.mockResolvedValue({ data: null, error: { message: "x", context: { json: async () => ({ error: "limit" }) } } });
  expect(await paintTrip("t1")).toEqual({ ok: false, message: expect.stringMatching(/enough paintings/) });
  mockInvoke.mockResolvedValue({ data: null, error: { message: "x", context: { json: async () => ({ error: "forbidden" }) } } });
  expect(await paintTrip("t1")).toEqual({ ok: false, message: expect.stringMatching(/owner/) });
  mockInvoke.mockRejectedValue(new Error("Network request failed"));
  expect(await paintTrip("t1")).toEqual({ ok: false, message: expect.stringMatching(/offline/) });
});
