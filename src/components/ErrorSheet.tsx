import { ReactNode, useEffect, useRef } from "react";
import { Animated, Easing, Keyboard, Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { ErrorIcon, errorNotice } from "../domain/errorNotice";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { CircleAlert, Coins, History, ImagePlus, LogOut, MapPin, Receipt, Search, Shield, Flag, Ticket, Users, WifiOff } from "../icons";
import { motion } from "../theme/motion";
import { color, radius, space, type } from "../theme/tokens";

const ICONS: Record<ErrorIcon, typeof WifiOff> = { offline: WifiOff, changed: History, denied: Shield, invite: Ticket, signIn: LogOut, photo: ImagePlus, payment: Coins, expense: Receipt, place: MapPin, people: Users, gone: Search, locked: Flag, alert: CircleAlert };

// A failed action, shown where it can't be missed: a sheet with a picture of what went wrong, a headline that says it, and a Dismiss button that counts down.
// The darker part of the button drains away to the right; when it is gone the sheet closes by itself.
export function ErrorSheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const reduceMotion = useReducedMotion();
  const left = useRef(new Animated.Value(1)).current;
  const message = String(children);
  const { icon, headline, body } = errorNotice(message);
  const Icon = ICONS[icon];
  // Whether the headline is the message's own first sentence; then the two are one piece of text, read out once.
  const ownHeadline = body !== message;
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    Keyboard.dismiss();
    left.setValue(1);
    if (!reduceMotion) Animated.timing(left, { toValue: 0, duration: motion.errorMs, easing: Easing.linear, useNativeDriver: true }).start();
    // A timer closes it, not the animation's end, so it still closes with Reduce Motion on.
    const id = setTimeout(() => close.current(), motion.errorMs);
    return () => { clearTimeout(id); left.stopAnimation(); };
  }, [children, reduceMotion, left]);

  return (
    <Modal transparent visible animationType={reduceMotion ? "fade" : "slide"} onRequestClose={onClose} accessibilityViewIsModal>
      <View style={s.scrim}>
        <View style={s.sheet}>
          <View style={s.disc} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Icon size={36} color={color.paper} strokeWidth={2} />
          </View>
          {!ownHeadline && <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.title}>{headline}</Text>}
          <View accessible accessibilityRole="alert" accessibilityLiveRegion="assertive">
            <Text maxFontSizeMultiplier={1.3} style={s.body}>
              {ownHeadline && <Text style={s.title}>{headline + (body ? "\n" : "")}</Text>}
              {body}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onClose} style={s.button}>
            <Animated.View style={[s.countdown, { transform: [{ scaleX: left }] }]} />
            <Text maxFontSizeMultiplier={1.3} style={s.label}>Dismiss</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: { flex: 1, justifyContent: "flex-end", backgroundColor: color.scrim },
  sheet: { alignItems: "center", gap: space.s16, padding: space.s20, paddingTop: space.s32, paddingBottom: space.s40, backgroundColor: color.paper, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, borderCurve: "continuous" },
  disc: { width: 72, height: 72, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: color.alarmRed },
  title: { ...type.sheetTitle, color: color.obsidian, textAlign: "center" },
  body: { ...type.fieldValue, color: color.obsidian, textAlign: "center" },
  button: { alignSelf: "stretch", minHeight: 56, marginTop: space.s8, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, borderCurve: "continuous", overflow: "hidden", backgroundColor: color.softGrey },
  countdown: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: color.outline, transformOrigin: "right" },
  label: { ...type.buttonLarge, color: color.obsidian },
});
