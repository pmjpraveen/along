// Paints the trip's destination for the trip header. The owner only (the claim fails for anyone else), a few a day each. Needs OPENROUTER_API_KEY;
// IMAGE_MODEL overrides the model. The image is stored in the private covers bucket with the service role, then attached through set_trip_painting
// as the caller, so the database decides who may.
import { buildPaintingRequest, cleanPlace, MAX_BYTES, parsePaintingReply, paintingPath } from "./logic.ts";

const MODEL = Deno.env.get("IMAGE_MODEL") ?? "google/gemini-2.5-flash-image";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body: { tripId?: string };
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  if (!body.tripId) return json({ error: "not_found" }, 404);

  const base = Deno.env.get("SUPABASE_URL");
  const caller = { apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "", Authorization: req.headers.get("Authorization") ?? "", "Content-Type": "application/json" };
  const trips = await fetch(`${base}/rest/v1/trips?id=eq.${encodeURIComponent(body.tripId)}&select=destination_name`, { headers: caller });
  const trip = trips.ok ? (await trips.json())[0] : null;
  const place = cleanPlace(trip?.destination_name);
  if (!place) return json({ error: "not_found" }, 404);
  const claim = await fetch(`${base}/rest/v1/rpc/claim_trip_painting`, { method: "POST", headers: caller, body: JSON.stringify({ p_trip: body.tripId }) });
  if (!claim.ok) return json({ error: (await claim.text()).includes("painting_limit") ? "limit" : "forbidden" }, claim.status === 400 ? 429 : 403);

  const key = Deno.env.get("OPENROUTER_API_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!key || !service) return json({ error: "not_configured" }, 503);
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "along" },
    body: JSON.stringify(buildPaintingRequest(place, MODEL)),
  }).catch(() => null);
  if (res?.status === 429) return json({ error: "busy" }, 503);
  if (res?.status === 402) return json({ error: "no_credit" }, 503);
  if (!res?.ok) return json({ error: "model_failed", detail: res ? `${res.status} ${(await res.text()).slice(0, 300)}` : "no response" }, 502);
  const out = await res.json().catch(() => null);
  const image = parsePaintingReply(out);
  if (!image) return json({ error: "model_failed", detail: `no image in reply: ${JSON.stringify(out)?.slice(0, 300)}` }, 502);
  const bytes = Uint8Array.from(atob(image.base64), (c) => c.charCodeAt(0));
  if (bytes.length > MAX_BYTES) return json({ error: "too_big" }, 502);

  const path = paintingPath(body.tripId, Date.now(), image.ext);
  const up = await fetch(`${base}/storage/v1/object/covers/${path}`, { method: "POST", headers: { apikey: service, Authorization: `Bearer ${service}`, "Content-Type": image.mime }, body: bytes });
  if (!up.ok) return json({ error: "save_failed" }, 502);
  const set = await fetch(`${base}/rest/v1/rpc/set_trip_painting`, { method: "POST", headers: caller, body: JSON.stringify({ p_trip: body.tripId, p_path: path }) });
  return set.ok ? json({ ok: true }) : json({ error: "save_failed" }, 502);
});
