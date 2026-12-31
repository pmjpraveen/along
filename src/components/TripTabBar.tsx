import { useEffect, useState } from "react";
import { Image, Platform, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { EASE_OUT, motion } from "../theme/motion";
import { Plus } from "../icons";
import { color, font, radius, shadow, space } from "../theme/tokens";
import { glossFill, glossPressed } from "./Buttons";
import { Pressable } from "./Pressable";
import { useAddMenu } from "./TripAddMenu";

const TABS = [
  { name: "index", label: "Trip", icon: require("../../assets/tab-icons/trip.png"), on: require("../../assets/tab-icons/trip-selected.png") },
  { name: "expenses", label: "Expenses", icon: require("../../assets/tab-icons/expenses.png"), on: require("../../assets/tab-icons/expenses-selected.png") },
  { name: "activity", label: "Activity", icon: require("../../assets/tab-icons/activity.png"), on: require("../../assets/tab-icons/activity-selected.png") },
] as const;

type Props = {
  state: { index: number; routes: { key: string; name: string }[] };
  navigation: { emit: (e: { type: "tabPress"; target: string; canPreventDefault: true }) => { defaultPrevented: boolean }; navigate: (name: string) => void };
};

// The trip's bottom bar: one row with equal side margins. A pill with the three tabs fills the width, and the round "+" (everything you add to
// the trip) sits at its end at the same height, so the two line up. It floats over the page, which scrolls underneath.
export function TripTabBar({ state, navigation }: Props) {
  const { bottom } = useSafeAreaInsets();
  const setOpen = useAddMenu((s) => s.set);
  const current = state.routes[state.index]?.name;
  const [w, setW] = useState(0);
  const reduced = useReducedMotion();
  const tabW = (w - space.s8) / TABS.length;
  const at = Math.max(0, TABS.findIndex((t) => t.name === current));
  const x = useSharedValue(0);
  useEffect(() => { x.value = reduced || !w ? at * tabW : withTiming(at * tabW, { duration: motion.slideMs, easing: EASE_OUT }); }, [at, tabW, w, reduced, x]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  // iOS lets the bar dip into the home indicator's room. Android's bottom area holds the gesture handle or the back and home buttons, so the bar sits above it.
  const lift = Math.max(Platform.OS === "android" ? bottom + space.s8 : bottom - space.s8, space.s12);
  return (
    <>
    <View pointerEvents="none" style={[s.fade, { height: lift + H + space.s32 }]} />
    <View pointerEvents="box-none" style={[s.row, { bottom: lift }]}>
      <View style={s.pill} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && <Animated.View pointerEvents="none" style={[s.thumb, { width: tabW }, slide]} />}
        {TABS.map((t) => {
          const route = state.routes.find((r) => r.name === t.name);
          if (!route) return null;
          const focused = current === t.name;
          const press = () => {
            const e = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !e.defaultPrevented) navigation.navigate(t.name);
          };
          const ink = focused ? glossFill.backgroundColor : color.iconInk;
          return (
            <Pressable key={t.name} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: focused }} onPress={press} style={s.tab}>
              <Image source={focused ? t.on : t.icon} style={[s.icon, { tintColor: ink }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
              <Text maxFontSizeMultiplier={1.2} style={[s.label, focused && s.labelOn, { color: ink }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Add to trip" onPress={() => setOpen(true)} style={({ pressed }) => [s.plus, pressed && s.pressed]}>
        <Plus size={22} color={color.paper} strokeWidth={2.5} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      </Pressable>
    </View>
    </>
  );
}

const H = 64;
const s = StyleSheet.create({
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, experimental_backgroundImage: `linear-gradient(to bottom, rgba(255,255,255,0), ${color.paper} 60%)` },
  row: { position: "absolute", left: space.s16, right: space.s16, flexDirection: "row", alignItems: "center", gap: space.s12 },
  pill: {
    flex: 1, minHeight: H, flexDirection: "row", alignItems: "center", padding: space.s4 - 1, borderRadius: radius.pill, borderCurve: "continuous",
    backgroundColor: color.paper, borderWidth: 1, borderColor: color.outline, ...shadow.itemLight,
  },
  tab: { flex: 1, minHeight: H - space.s8, alignItems: "center", justifyContent: "center", gap: space.s4, borderRadius: radius.pill, borderCurve: "continuous" },
  thumb: { position: "absolute", left: space.s4 - 1, top: space.s4 - 1, height: H - space.s8, backgroundColor: color.softGrey, borderRadius: radius.pill, borderCurve: "continuous" },
  icon: { width: 25, height: 25 },
  label: { fontFamily: font.medium, fontSize: 11, lineHeight: 14 },
  labelOn: { fontFamily: font.semibold },
  plus: { width: H, height: H, borderRadius: radius.pill, borderCurve: "continuous", ...glossFill, alignItems: "center", justifyContent: "center" },
  pressed: glossPressed,
});
