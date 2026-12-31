import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { Linking, Modal, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { Button } from "./Buttons";
import { haptic } from "../haptics";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { X } from "../icons";
import { motion } from "../theme/motion";
import { color, font, radius, space, type } from "../theme/tokens";
import { Pressable } from "./Pressable";

// "Update required": a card that slides up over Home while this install is behind the store. The purple along tile on top, a short line, and one
// Download update button that opens this platform's store page. The cross (or tapping outside) puts it away until the app is opened again.
// The scrim and the card are separate layers: the scrim only fades while the card alone slides (with Reduce Motion both just appear).
export function UpdateSheet({ storeUrl }: { storeUrl: string }) {
  const [open, setOpen] = useState(true);
  const reduced = useReducedMotion();
  const { height } = useWindowDimensions();
  const p = useSharedValue(reduced ? 1 : 0);   // 0 = away, 1 = in place
  useEffect(() => { p.value = reduced ? 1 : withSpring(1, motion.sheet); }, [p, reduced]);
  const close = () => {
    if (reduced) return setOpen(false);
    p.value = withTiming(0, { duration: motion.exitMs }, (done) => { if (done) runOnJS(setOpen)(false); });
  };
  const scrim = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, p.value)) }));
  const card = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * height }] }));
  return (
    <Modal transparent visible={open} animationType="none" onRequestClose={close} accessibilityViewIsModal>
      <View style={s.root}>
        <Animated.View style={[s.scrim, scrim]}>
          <BlurView pointerEvents="none" intensity={30} tint="default" style={s.fill} />
          <Pressable accessibilityRole="button" accessibilityLabel="Not now" onPress={close} style={s.over} />
        </Animated.View>
        <Animated.View style={[s.card, card]}>
          <View style={s.hero}>
            <Image accessibilityIgnoresInvertColors source={require("../../assets/images/update-hero.jpg")} contentFit="cover" style={s.image} />
            <Pressable accessibilityRole="button" accessibilityLabel="Not now" onPress={close} hitSlop={space.s8} style={s.back}>
              <X size={22} color={color.paper} strokeWidth={2} />
            </Pressable>
          </View>
          <View accessibilityRole="alert" style={s.text}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.title}>Update required</Text>
            <Text maxFontSizeMultiplier={1.4} style={s.body}>We have fixed some bugs in our most recent update. Please update to the latest version of the app.</Text>
          </View>
          <View style={s.action}>
            <Button label="Download update" onPress={() => { haptic.tap(); Linking.openURL(storeUrl); }} accessibilityHint="Opens the store" />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  scrim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color.scrim },
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  over: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  card: { marginHorizontal: space.s8, marginBottom: space.s8, overflow: "hidden", borderRadius: 56, borderCurve: "continuous", backgroundColor: color.paper },
  hero: { aspectRatio: 2, backgroundColor: color.obsidian },
  image: { width: "100%", height: "100%" },
  back: { position: "absolute", top: space.s16, right: space.s16, width: 48, height: 48, borderRadius: radius.pill, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: color.glass },
  text: { gap: space.s8, paddingHorizontal: space.s20, paddingTop: space.s16 },
  title: { ...type.label, fontFamily: font.medium, fontSize: 18, lineHeight: 24, color: color.obsidian },
  body: { ...type.fieldValue, color: color.slate },
  action: { padding: space.s16 + 2 },
});
