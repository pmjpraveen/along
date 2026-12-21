// Pure parts of generate-trip-painting: the image request and the reading of its answer. The model's reply is untrusted, so it is checked here.
export const MAX_BYTES = 5_000_000;   // the covers bucket's size limit
const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

// The destination is text a person typed, so only letters, digits and plain punctuation go into the prompt.
export const cleanPlace = (s: unknown): string => (typeof s === "string" ? s : "").replace(/\s+/g, " ").replace(/[^\p{L}\p{N} ,.'-]/gu, "").trim().slice(0, 80);

export const paintingPrompt = (place: string) =>
  `A loose, atmospheric watercolour and gouache painting of ${place}: the landscape and landmarks the place is known for. Soft visible brush strokes, paper texture, ` +
  `a calm muted palette with warm light. Wide landscape composition with a quiet, less busy area in the lower half. No text, no letters, no signs, no faces.`;

export function buildPaintingRequest(place: string, model: string) {
  return { model, modalities: ["image", "text"], image_config: { aspect_ratio: "3:2" }, messages: [{ role: "user", content: paintingPrompt(place) }] };
}

// The image comes back as a data URI inside the first message's images list.
export function parsePaintingReply(out: unknown): { mime: string; ext: string; base64: string } | null {
  const url = (out as { choices?: { message?: { images?: { image_url?: { url?: unknown } }[] } }[] })?.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  const m = typeof url === "string" ? url.match(/^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/) : null;
  return m && TYPES[m[1]] ? { mime: m[1], ext: TYPES[m[1]], base64: m[2] } : null;
}

export const paintingPath = (tripId: string, now: number, ext: string) => `${tripId}/painting-${now}.${ext}`;
