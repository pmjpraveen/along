import { ReactNode } from "react";
import { ArrowLeft, X } from "../icons";
import { StyleSheet, View } from "react-native";
import Animated, { Extrapolation, interpolate, SharedValue, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color, space, type } from "../theme/tokens";
import { Pressable } from "./Pressable";

// The page header: a plain back arrow (and at most one action on the right) fixed at the top, with the page's large title in the content below.
// Once that title scrolls away, a small one fades in at the centre and the row turns solid white.
export const PINNED_BACK_H = 48;

export function useScrollY() {
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { scrollY.value = e.contentOffset.y; });
  return { scrollY, onScroll };
}

// The padding a page's content needs at the top so it starts just below the pinned button.
export const useContentTop = () => useSafeAreaInsets().top + space.s16 + PINNED_BACK_H + space.s16;

// The bare arrow (or cross, on a slide-up screen) every page header starts with.
export function HeaderButton({ kind = "back", onPress }: { kind?: "back" | "close"; onPress: () => void }) {
  const Icon = kind === "back" ? ArrowLeft : X;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={kind === "back" ? "Back" : "Close"} onPress={onPress} hitSlop={space.s4} style={s.back}>
      <Icon size={24} color={color.brandBlack} strokeWidth={2.25} />
    </Pressable>
  );
}

type Props = { onPress: () => void; scrollY: SharedValue<number>; title?: string; action?: ReactNode };

export function PinnedBack({ onPress, scrollY, title, action }: Props) {
  const { top } = useSafeAreaInsets();
  const bg = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [0, 12], [0, 1], Extrapolation.CLAMP) }));
  const small = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [32, 56], [0, 1], Extrapolation.CLAMP) }));
  return (
    <View pointerEvents="box-none" style={[s.wrap, { height: top + space.s16 + PINNED_BACK_H + space.s8, paddingTop: top + space.s16 }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.bg, bg]} />
      <HeaderButton onPress={onPress} />
      {/* A repeat of the heading below, so screen readers skip it. */}
      <Animated.Text accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" numberOfLines={1} maxFontSizeMultiplier={1.3} style={[s.title, { top: top + space.s16 + (PINNED_BACK_H + space.s8 - type.label.lineHeight) / 2 }, small]}>{title}</Animated.Text>
      <View style={s.action}>{action}</View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", gap: space.s8, position: "absolute", top: 0, left: 0, right: 0, zIndex: 5, paddingHorizontal: space.s20 },
  bg: { backgroundColor: color.paper },
  back: { width: PINNED_BACK_H, height: PINNED_BACK_H, alignItems: "flex-start", justifyContent: "center" },
  // Centred on the screen whatever sits either side; the insets keep a long one clear of the two buttons.
  title: { ...type.label, position: "absolute", left: space.s20 + PINNED_BACK_H, right: space.s20 + PINNED_BACK_H, textAlign: "center", color: color.obsidian },
  action: { marginLeft: "auto" },
});
