// Pure parts of trip-photo: the search words and the reading of Unsplash's answer.

// The destination is text a person typed, so only letters, digits and plain punctuation are sent on.
export const cleanPlace = (s: unknown): string => (typeof s === "string" ? s : "").replace(/[^\p{L}\p{N}.'-]+/gu, " ").trim().slice(0, 80);

export type Photo = { url: string; photographer: string; link: string; download: string };

// The only address the function will call back to, so a caller cannot send the key anywhere else.
export const isDownloadUrl = (s: unknown): s is string => typeof s === "string" && s.startsWith("https://api.unsplash.com/photos/");

// Unsplash lists its best match first. Only its own https addresses are passed on.
export function pickUnsplash(out: unknown): Photo | null {
  const list = (out as { results?: unknown })?.results;
  for (const p of Array.isArray(list) ? list : []) {
    const url = p?.urls?.regular, link = p?.user?.links?.html, who = p?.user?.name, download = p?.links?.download_location;
    if (typeof url === "string" && url.startsWith("https://images.unsplash.com/") && typeof link === "string" && link.startsWith("https://unsplash.com/") && typeof who === "string" && isDownloadUrl(download)) {
      return { url, photographer: who.slice(0, 60), link: `${link}?utm_source=along&utm_medium=referral`, download };
    }
  }
  return null;
}
