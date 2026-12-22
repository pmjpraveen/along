// When to ask for a store rating. The system shows its own rating sheet and records the stars straight to the App Store or Play Store; the
// phone also limits how often it appears, so this only decides when we try: from the 3rd time the app is opened, then at most once every 30 days.
export type ReviewState = { opens: number; lastAskedAt: number | null };
export const REVIEW_AFTER_OPENS = 3;
export const REVIEW_GAP_MS = 30 * 86_400_000;

export const shouldAskForReview = (s: ReviewState, now: number): boolean =>
  s.opens >= REVIEW_AFTER_OPENS && (s.lastAskedAt === null || now - s.lastAskedAt >= REVIEW_GAP_MS);
