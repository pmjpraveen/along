import { useRouter } from "expo-router";
import { createContext, ReactNode, useContext } from "react";
import { Platform, ScrollView, ScrollViewProps, StyleSheet, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView, NativeGesture } from "react-native-gesture-handler";
import Animated, { SharedValue, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { shouldDismiss } from "../domain/gesture";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { EASE_IN_OUT, motion } from "../theme/motion";
import { color, radius, space } from "../theme/tokens";
import { Scrim } from "./Scrim";

const android = Platform.OS === "android";

// iOS draws a modal screen as a sheet by itself, and lets it be pulled down to close. Android draws it full screen, under the status bar, so
// there the screen is see-through and SheetScreen draws the sheet: below the status bar, rounded at the top, over the usual scrim.
export const sheetOptions = android
  ? ({ presentation: "transparentModal", animation: "slide_from_bottom", contentStyle: { backgroundColor: "transparent" } } as const)
  : ({ presentation: "modal" } as const);

const Drag = createContext<{ scroll: NativeGesture; offset: SharedValue<number> } | null>(null);

export function SheetScreen({ children }: { children: ReactNode }) {
  return android ? <AndroidSheet>{children}</AndroidSheet> : <>{children}</>;
}

// A sheet's main scrolling area. On Android a pull down while it is at its top drags the whole sheet instead.
export function SheetScrollView(props: ScrollViewProps) {
  const drag = useContext(Drag);
  if (!drag) return <ScrollView {...props} />;
  return (
    <GestureDetector gesture={drag.scroll}>
      <ScrollView {...props} overScrollMode="never" scrollEventThrottle={16} onScroll={(e) => { drag.offset.value = e.nativeEvent.contentOffset.y; }} />
    </GestureDetector>
  );
}

function AndroidSheet({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const y = useSharedValue(0);
  const offset = useSharedValue(0);   // how far the sheet's content has scrolled
  const from = useSharedValue(0);     // the finger's travel already spent scrolling back to the top
  const scroll = Gesture.Native();
  const close = () => router.back();
  const pan = Gesture.Pan()
    .activeOffsetY(10)
    .failOffsetX([-20, 20])
    .simultaneousWithExternalGesture(scroll)
    .onBegin(() => { from.value = 0; })
    .onUpdate((e) => {
      if (offset.value > 0) { from.value = e.translationY; y.value = 0; return; }
      y.value = Math.max(0, e.translationY - from.value);
    })
    .onEnd((e) => {
      if (y.value > 0 && shouldDismiss(y.value, e.velocityY, height - top)) {
        if (reduced) scheduleOnRN(close);
        else y.value = withTiming(height, { duration: motion.exitMs, easing: EASE_IN_OUT }, (done) => { if (done) scheduleOnRN(close); });
      } else y.value = reduced ? 0 : withSpring(0, motion.settle);
    });
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <GestureHandlerRootView style={[s.screen, { paddingTop: top + space.s8 }]}>
      <Scrim />
      <Drag.Provider value={{ scroll, offset }}>
        <GestureDetector gesture={pan}>
          <Animated.View style={[s.sheet, style]}>{children}</Animated.View>
        </GestureDetector>
      </Drag.Provider>
    </GestureHandlerRootView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  sheet: { flex: 1, overflow: "hidden", borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, backgroundColor: color.paper },
});
