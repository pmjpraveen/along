import { requireOptionalNativeModule } from "expo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { shouldAskForReview, type ReviewState } from "./domain/review";

const KEY = "along.review";

// Counts this app open and, when it is time, shows the phone's own rating sheet. Needs the expo-store-review native module, which builds
// made before it was added do not have: then this quietly does nothing.
export async function countOpenAndMaybeAsk(now = Date.now()): Promise<void> {
  try {
    const saved: ReviewState = JSON.parse((await AsyncStorage.getItem(KEY)) ?? "null") ?? { opens: 0, lastAskedAt: null };
    const state = { ...saved, opens: saved.opens + 1 };
    // Builds made before the native module was added do not have it, and requiring its JS then throws a fatal error that try/catch cannot stop; so look for the native side first.
    if (shouldAskForReview(state, now) && requireOptionalNativeModule("ExpoStoreReview")) {
      const StoreReview = require("expo-store-review") as typeof import("expo-store-review");
      if (await StoreReview.isAvailableAsync()) { state.lastAskedAt = now; await StoreReview.requestReview(); }
    }
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch { /* a rating prompt is never worth an error */ }
}
