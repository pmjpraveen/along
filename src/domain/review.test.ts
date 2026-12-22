import { REVIEW_GAP_MS, shouldAskForReview } from "./review";

test("US-RATE the rating sheet waits until the 3rd open", () => {
  expect(shouldAskForReview({ opens: 2, lastAskedAt: null }, 0)).toBe(false);
  expect(shouldAskForReview({ opens: 3, lastAskedAt: null }, 0)).toBe(true);
});

test("US-RATE after it was shown it does not come back for 30 days", () => {
  expect(shouldAskForReview({ opens: 9, lastAskedAt: 1000 }, 1000 + REVIEW_GAP_MS - 1)).toBe(false);
  expect(shouldAskForReview({ opens: 9, lastAskedAt: 1000 }, 1000 + REVIEW_GAP_MS)).toBe(true);
});
