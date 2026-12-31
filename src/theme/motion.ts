import { Easing } from "react-native-reanimated";
import { spring } from "../domain/gesture";

// The one place for motion values. Springs are response (s) and damping ratio; default to no overshoot (1) and add bounce (~0.8)
// only where the gesture carried momentum, such as flicking a sheet.
export const motion = {
  sheet: spring(0.3, 0.8),
  settle: spring(0.4, 1),
  exitMs: 200,        // a sheet or dialog leaving on its own (close, scrim tap) is quicker than it arrived, so the screen is usable again at once
  mapGlideMs: 400,    // the trip map moving from one stop to the next
  fadeMs: 150,        // a quick crossfade when content swaps in place (another day, a confirmation)
  errorMs: 5000,      // how long an error sheet stays, shown draining on its Dismiss button
  toastMs: 2200,      // how long a confirmation stays
  toastActionMs: 5000,   // how long one with an Undo stays, so there is time to reach it
  pressMs: 120,
  updatePulse: { ms: 1800, scale: 1.45 },   // the update button's two rings: each swells out and fades over this long, the second half a cycle behind, and keeps repeating
  slideMs: 220,       // the selected pill sliding to another segment, and the list changing under it
  stampMs: 500,       // the passport stamp pressing down on the completion screen, the one moment allowed past 400 ms
  stampFrom: 1.12,    // the stamp starts this much larger and settles to 1
  settledFrom: 0.9,   // the "everyone's settled" badge grows from this scale
  bannerRise: 8,      // the offline strip rises this many points while fading in
  bannerMs: 200,      // the offline strip sliding in
  splash: { holdMs: 100, writeMs: 1500, restMs: 200, zoomMs: 600 },   // the opening animation: the wordmark is written, rests, then zooms through the o into the app
  shine: { sweepMs: 1600, restMs: 3200, buttonSweepMs: 900, buttonRestMs: 500 },   // the glint across the passport cover and the Start new trip button
  skeleton: { pulseMs: 800, low: 0.45 },   // a loading placeholder breathes between full and this opacity, on the UI thread
  book: { turnMs: 520, foldMs: 650, rotateMs: 750 },   // a passport page turning; opening or closing the cover is two beats one after the other: the cover folding, and the whole book rotating
  confetti: { ms: 2400, pieces: 36 },   // the payment-recorded confetti: how long it falls, and how many pieces
  marqueeMs: 90000,   // the sign-in photo cards drift once around their ten-card loop in this long, at a steady pace
  flipMs: 400,        // the recap card turning over when it is tapped
  pressScale: 0.98,   // a touch dips the control to this size at once
} as const;

// Strong ease-out for anything entering or answering a touch; never ease-in on UI.
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const EASE_SHINE = Easing.inOut(Easing.quad);
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
// The splash's final zoom speeds up all the way to the cut, so there is no slowing-down pause before the app appears.
export const EASE_WRITE = Easing.bezier(0.35, 0, 0.35, 1);   // a hand starting and lifting
export const EASE_ZOOM_THROUGH = Easing.bezier(0.55, 0, 1, 0.45);
