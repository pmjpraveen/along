// A cover photo of a trip's place from Unsplash, kept behind a function so the key never ships in the app. Signed-in people only.
// Needs the UNSPLASH_ACCESS_KEY secret. A demo key allows 50 calls an hour; past that the app falls back to Wikipedia.
// { place } searches; { download } tells Unsplash a suggested photo was used, as its rules require.
import { cleanPlace, isDownloadUrl, pickUnsplash } from "./logic.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body: { place?: unknown; download?: unknown };
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }

  // The public key alone passes the gateway, so ask who is calling.
  const who = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, { headers: { apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "", Authorization: req.headers.get("Authorization") ?? "" } });
  if (!who.ok) return json({ error: "forbidden" }, 403);

  const key = Deno.env.get("UNSPLASH_ACCESS_KEY");
  if (!key) return json({ error: "not_configured" }, 503);
  const headers = { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" };

  if (isDownloadUrl(body.download)) {
    const sent = await fetch(body.download, { headers }).catch(() => null);
    return sent?.ok ? json({ ok: true }) : json({ error: "download_failed" }, 502);
  }
  const place = cleanPlace(body.place);
  if (!place) return json({ photo: null });
  const res = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(place)}&orientation=landscape&content_filter=high&per_page=5`, { headers }).catch(() => null);
  if (!res?.ok) return json({ error: "search_failed" }, 502);
  return json({ photo: pickUnsplash(await res.json().catch(() => null)) });
});
