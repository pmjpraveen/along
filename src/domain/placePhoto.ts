// Choosing a photo for a place from Wikipedia's search results: the best-ranked article that has a landscape photo, else the best-ranked with any photo.
type Page = { index?: number; thumbnail?: { source: string; width: number; height: number } };

export function pickPhoto(pages: Page[]): string | null {
  const ranked = pages.filter((p) => p.thumbnail).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const wide = ranked.find((p) => p.thumbnail!.width >= p.thumbnail!.height * 1.2);
  return (wide ?? ranked[0])?.thumbnail?.source ?? null;
}
