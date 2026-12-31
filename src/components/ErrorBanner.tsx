import { ReactNode, useEffect, useRef } from "react";
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { initialWindowMetrics } from "react-native-safe-area-context";
import { FullWindowOverlay } from "react-native-screens";

import { ErrorIcon, errorNotice } from "../domain/errorNotice";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { CircleAlert, Coins, Flag, History, ImagePlus, LogOut, MapPin, Receipt, Search, Shield, Ticket, Users, WifiOff, X } from "../icons";
import { motion } from "../theme/motion";
import { color, radius, shadow, space, type } from "../theme/tokens";

const ICONS: Record<ErrorIcon, typeof WifiOff> = { offline: WifiOff, changed: History, denied: Shield, invite: Ticket, signIn: LogOut, photo: ImagePlus, payment: Coins, expense: Receipt, place: MapPin, people: Users, gone: Search, locked: Flag, alert: CircleAlert };

type Props = {
  children: ReactNode;
  warning?: boolean;          // yellow with dark text instead of red with white
  floating?: boolean;         // over the top of the screen (a failed action) rather than in the page
  onClose?: () => void;       // without it the banner stays: no close button and no timer
};

// The error banner: a solid block with a picture of what went wrong in a square, the failed thing in bold, and, when it goes away by
// itself, a close button and a line along the bottom that runs out as the time does.
export function ErrorBanner({ children, warning, floating, onClose }: Props) {
  const top = initialWindowMetrics?.insets.top ?? 0;   // the device's own inset, so screens and tests need no provider
  const reduceMotion = useReducedMotion();
  const left = useRef(new Animated.Value(1)).current;
  const close = useRef(onClose);
  close.current = onClose;
  const timed = !!onClose;

  const message = String(children);
  const { icon, headline, body } = errorNotice(message);
  const Icon = warning ? CircleAlert : ICONS[icon];
  const ownHeadline = body !== message;       // the message's own first sentence is the bold lead

  useEffect(() => {
    if (!timed) return;
    left.setValue(1);
    if (!reduceMotion) Animated.timing(left, { toValue: 0, duration: motion.errorMs, easing: Easing.linear, useNativeDriver: true }).start();
    // A timer closes it, not the animation's end, so it still closes with Reduce Motion on.
    const id = setTimeout(() => close.current?.(), motion.errorMs);
    return () => { clearTimeout(id); left.stopAnimation(); };
  }, [message, timed, reduceMotion, left]);

  const ink = warning ? color.obsidian : color.paper;
  const fill = warning ? color.warning : color.alarmRed;
  const banner = (
    <View style={[s.box, { backgroundColor: fill }, floating && [s.floating, { top: top + space.s8 }]]}>
      <View style={[s.square, { backgroundColor: ink }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon size={18} color={fill} strokeWidth={2.5} />
      </View>
      <View style={s.texts}>
        {floating && !ownHeadline && <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[s.lead, { color: ink }]}>{headline}</Text>}
        <View accessible accessibilityRole="alert" accessibilityLiveRegion="assertive">
          <Text maxFontSizeMultiplier={1.4} style={[s.text, { color: ink }]}>
            {ownHeadline && <Text style={s.lead}>{headline + (body ? " " : "")}</Text>}
            {body}
          </Text>
        </View>
      </View>
      {timed && (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onClose} hitSlop={space.s12} style={s.close}>
            <X size={22} color={ink} strokeWidth={2.5} />
          </Pressable>
          <Animated.View style={[s.timer, { transform: [{ scaleX: left }] }]} />
        </>
      )}
    </View>
  );

  if (!floating) return banner;
  // A failed action sits above everything, slide-up screens included. On iOS that is the window itself; not modal to VoiceOver.
  if (Platform.OS === "ios") return <FullWindowOverlay unstable_accessibilityContainerViewIsModal={false}>{banner}</FullWindowOverlay>;
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable accessible={false} style={s.outside} onPress={onClose} />
      {banner}
    </Modal>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: "row", alignItems: "flex-start", gap: space.s16, padding: space.s16, borderRadius: radius.small, borderCurve: "continuous", overflow: "hidden" },
  floating: { position: "absolute", left: space.s12, right: space.s12, ...shadow.itemLight },
  square: { width: 24, height: 24, borderRadius: space.s4, alignItems: "center", justifyContent: "center" },
  texts: { flex: 1 },
  text: { ...type.fieldValue },
  lead: { ...type.label },
  close: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
  timer: { position: "absolute", left: 0, right: 0, bottom: 0, height: 5, backgroundColor: "rgba(0,0,0,0.25)", transformOrigin: "left" },
  outside: { flex: 1 },
});
