import { useEffect } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { Image } from "expo-image";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { motion } from "../theme/motion";
import { color, radius, space } from "../theme/tokens";

const PHOTOS = [
  require("../../assets/illustrations/trip-taj.webp"),
  require("../../assets/illustrations/trip-lake.webp"),
  require("../../assets/illustrations/trip-kolkata-temple.webp"),
  require("../../assets/illustrations/trip-gardens.webp"),
  require("../../assets/illustrations/trip-louvre.webp"),
  require("../../assets/illustrations/trip-fushimi.webp"),
  require("../../assets/illustrations/trip-mysore.webp"),
  require("../../assets/illustrations/trip-temple-hall.webp"),
  require("../../assets/illustrations/trip-hutheesing.webp"),
  require("../../assets/illustrations/trip-lodhi.webp"),
];
const CARDS = PHOTOS.map((src, i) => ({ src, tilt: i % 2 ? 5 : -4 }));
const W = 164, H = 224, FRAME = 8, GAP = space.s16;
const SET = CARDS.length * (W + FRAME * 2 + GAP);

// Photo cards on white tilted frames that drift left in a loop, forever: the set is drawn twice and slides one set's width.
// Reduce Motion leaves them still. Decorative only, so it is hidden from screen readers.
export function TripMarquee() {
  const reduced = useReducedMotion();
  const h = Math.min(H, Math.round(useWindowDimensions().height * 0.235));   // shorter phones get shorter cards, so the buttons stay on screen
  const x = useSharedValue(0);
  useEffect(() => {
    if (reduced) { x.value = 0; return; }
    x.value = withRepeat(withTiming(-SET, { duration: motion.marqueeMs, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(x);
  }, [reduced, x]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.window}>
      <Animated.View style={[s.row, slide]}>
        {[0, 1].flatMap((k) => CARDS.map((c, i) => (
          <View key={`${k}-${i}`} style={[s.frame, { transform: [{ rotate: `${c.tilt}deg` }] }]}>
            <Image source={c.src} contentFit="cover" style={[s.photo, { height: h }]} />
          </View>
        )))}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  window: { alignSelf: "stretch", overflow: "hidden", marginHorizontal: -space.s20, paddingTop: space.s12, paddingBottom: space.s24 },
  row: { flexDirection: "row", gap: GAP, width: SET * 2 },
  frame: { padding: FRAME, backgroundColor: color.paper, borderRadius: radius.tile, borderCurve: "continuous", boxShadow: "0 8px 18px -6px rgba(0,0,0,0.18)" },
  photo: { width: W, borderRadius: radius.tile - FRAME + 4, borderCurve: "continuous" },
});
