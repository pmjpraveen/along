import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions } from "react-native";
import Animated, { cancelAnimation, interpolate, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Defs, G, Mask, Path } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { EASE_WRITE, EASE_ZOOM_THROUGH, motion } from "../theme/motion";
import { splashArt } from "../theme/tokens";
import { PEN_D, PEN_LENGTH, SCRIPT_D, SCRIPT_W } from "./alongScript";

const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedPath = Animated.createAnimatedComponent(Path);

// The opening moment: the wordmark is written by an unseen pen, in from the left edge and out through the right, then the view zooms through
// the "o" and cuts to the app. The first frame is the plain background, matching the native splash. Tap to skip. With Reduce Motion on the
// word is simply there, then fades. Runs once per launch.
const BLEED = 1.02;                        // a touch wider than the screen, so the line's rounded ends sit off both edges
const MID_Y = 141;                         // the wordmark's vertical middle, in its own units
const HOLE = { x: 463, y: 133 };           // the middle of the "o", where the zoom heads
const ZOOM = 40;                           // enough for the o's counter to swallow the screen
const PEN_WIDTH = 31;                      // just wider than the ink, so the reveal leaves nothing behind
const DEPTH = 16;                          // how far the letters stand out, in the wordmark's units
// The sides of the 3D letters: a copy of the word at every unit of depth, farthest first, each a shade nearer the front colour. One-unit
// steps are about a pixel on screen, so they read as one smooth side rather than a stack.
const mix = (from: string, to: string, t: number) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(from.slice(i, i + 2), 16) * (1 - t) + parseInt(to.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("")}`;
const SIDES = Array.from({ length: DEPTH }, (_, i) => ({ d: DEPTH - i, fill: mix(splashArt.sideFar, splashArt.side, i / (DEPTH - 1)) }));

export function AnimatedSplash({ ready, onShown, onDone }: { ready: boolean; onShown: () => void; onDone: () => void }) {
  const { width: w, height: h } = useWindowDimensions();
  const reduced = useReducedMotion();
  const write = useSharedValue(0);
  const zoom = useSharedValue(0);
  const fade = useSharedValue(1);
  const [written, setWritten] = useState(false);
  const started = useRef(false);
  const t0 = useRef(Date.now());

  // Writing starts at once; only the zoom into the app waits for the session and fonts.
  useEffect(() => {
    if (reduced) return;
    write.value = withDelay(motion.splash.holdMs, withTiming(1, { duration: motion.splash.writeMs, easing: EASE_WRITE }, (done) => { if (done) scheduleOnRN(setWritten, true); }));
  }, [reduced, write]);
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    if (reduced) {
      fade.value = withDelay(motion.splash.holdMs + motion.splash.restMs, withTiming(0, { duration: motion.fadeMs }, (done) => { if (done) scheduleOnRN(onDone); }));
      return;
    }
    const zoomAt = motion.splash.holdMs + motion.splash.writeMs + motion.splash.restMs;
    const wait = Math.max(0, zoomAt - (Date.now() - t0.current));
    zoom.value = withDelay(wait, withTiming(1, { duration: motion.splash.zoomMs, easing: EASE_ZOOM_THROUGH }, (done) => { if (done) scheduleOnRN(onDone); }));
  }, [ready, reduced, fade, zoom, onDone]);

  const skip = () => { cancelAnimation(write); cancelAnimation(zoom); cancelAnimation(fade); onDone(); };

  // Scaled inside the SVG, so every frame of the zoom is redrawn as a sharp vector.
  const place = useAnimatedProps(() => {
    const k0 = (w * BLEED) / SCRIPT_W;
    const k = k0 * interpolate(zoom.value, [0, 1], [1, ZOOM]);
    const toCentre = Math.min(1, zoom.value * 2.5);   // the o drifts to the middle early, while the zoom is still small
    const x = w / 2 + (HOLE.x - SCRIPT_W / 2) * k0 * (1 - toCentre);
    const y = h / 2 + (HOLE.y - MID_Y) * k0 * (1 - toCentre);
    return { matrix: [k, 0, 0, k, x - k * HOLE.x, y - k * HOLE.y] };
  });
  const pen = useAnimatedProps(() => ({ strokeDashoffset: PEN_LENGTH * (1 - write.value) }));
  // The last sliver of the zoom is the cut: the app is already showing underneath when the overlay is removed.
  const root = useAnimatedStyle(() => ({ opacity: fade.value * interpolate(zoom.value, [0, 0.8, 1], [1, 1, 0]) }));
  const masked = !reduced && !written;

  return (
    <Animated.View style={[s.root, root]} onLayout={onShown}>
      <Pressable accessibilityRole="button" accessibilityLabel="Skip intro" onPress={skip} style={StyleSheet.absoluteFill}>
        <Svg width={w} height={h} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <AnimatedG animatedProps={place as never}>
            <Defs>
              <Mask id="pen" maskUnits="userSpaceOnUse" x={-40} y={-20} width={1040} height={320}>
                <AnimatedPath d={PEN_D} x={DEPTH / 2} y={DEPTH / 2} stroke="#fff" strokeWidth={PEN_WIDTH + DEPTH} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={[PEN_LENGTH, PEN_LENGTH]} animatedProps={pen} />
              </Mask>
            </Defs>
            <G mask={masked ? "url(#pen)" : undefined}>
              {SIDES.map(({ d, fill }) => <Path key={d} d={SCRIPT_D} x={d} y={d} fill={fill} fillRule="evenodd" />)}
              <Path d={SCRIPT_D} fill={splashArt.ink} fillRule="evenodd" />
            </G>
          </AnimatedG>
        </Svg>
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  root: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: splashArt.background },
});
