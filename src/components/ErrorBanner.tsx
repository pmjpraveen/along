import { ReactNode, useEffect, useRef } from "react";
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { initialWindowMetrics } from "react-native-safe-area-context";
import { FullWindowOverlay } from "react-native-screens";

import { ErrorIcon, errorNotice } from "../domain/errorNotice";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { CircleAlert, CircleCheck, Coins, Flag, History, ImagePlus, Info, LogOut, MapPin, Receipt, Search, Shield, Ticket, TriangleAlert, Users, WifiOff, X } from "../icons";
import { motion } from "../theme/motion";
import { color, palette, radius, shadow, space, type } from "../theme/tokens";

const ICONS: Record<ErrorIcon, typeof WifiOff> = { offline: WifiOff, changed: History, denied: Shield, invite: Ticket, signIn: LogOut, photo: ImagePlus, payment: Coins, expense: Receipt, place: MapPin, people: Users, gone: Search, locked: Flag, alert: CircleAlert };

export type BannerKind = "negative" | "warning" | "info" | "positive";

// Each kind's fill, the ink on it, and the shade behind its action pill.
const LOOK = {
  negative: { fill: color.alarmRed, ink: color.paper, pill: palette.red[700], icon: CircleAlert },
  warning: { fill: color.warning, ink: color.obsidian, pill: palette.yellow[200], icon: TriangleAlert },
  info: { fill: palette.blue[600], ink: color.paper, pill: palette.blue[700], icon: Info },
  positive: { fill: palette.green[600], ink: color.paper, pill: palette.green[700], icon: CircleCheck },
} as const;

type Props = {
  children: ReactNode;
  kind?: BannerKind;
  title?: string;                        // the bold first line; an error without one takes it from the message
  actionLabel?: string; onAction?: () => void;
  floating?: boolean;                    // over the top of the screen (a failed action) rather than in the page
  onClose?: () => void;                  // shows the close button
  timed?: boolean;                       // closes itself, with a line along the bottom that runs out as the time does
};

// The banner: a solid block in the colour of its kind, an icon, a bold headline over the message, then a close button or an action pill.
// An error shows a picture of what went wrong. Meaning never rests on colour alone: the icon and the words say it too.
export function ErrorBanner({ children, kind = "negative", title, actionLabel, onAction, floating, onClose, timed }: Props) {
  const top = initialWindowMetrics?.insets.top ?? 0;   // the device's own inset, so screens and tests need no provider
  const reduceMotion = useReducedMotion();
  const left = useRef(new Animated.Value(1)).current;
  const close = useRef(onClose);
  close.current = onClose;

  const message = String(children);
  const { fill, ink, pill, icon: KindIcon } = LOOK[kind];
  const notice = kind === "negative" || kind === "warning" ? errorNotice(message) : null;
  const specific = kind === "negative" && notice && notice.icon !== "alert" ? ICONS[notice.icon] : null;
  const ownHeadline = !title && !!notice && notice.body !== message;       // the message's own first sentence is the bold lead
  const headline = title ?? (ownHeadline || floating ? notice?.headline : undefined);
  const body = title || !notice ? children : notice.body;

  useEffect(() => {
    if (!timed) return;
    left.setValue(1);
    if (!reduceMotion) Animated.timing(left, { toValue: 0, duration: motion.errorMs, easing: Easing.linear, useNativeDriver: true }).start();
    // A timer closes it, not the animation's end, so it still closes with Reduce Motion on.
    const id = setTimeout(() => close.current?.(), motion.errorMs);
    return () => { clearTimeout(id); left.stopAnimation(); };
  }, [message, timed, reduceMotion, left]);

  const urgent = kind === "negative" || kind === "warning";
  const banner = (
    <View style={[s.box, { backgroundColor: fill }, floating && [s.floating, { top: top + space.s8 }]]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {specific ? (() => { const Icon = specific; return <Icon size={22} color={ink} strokeWidth={2.25} />; })()
          : <KindIcon size={22} color={fill} fill={ink} strokeWidth={2} />}
      </View>
      <View accessible accessibilityRole={urgent ? "alert" : undefined} accessibilityLiveRegion={urgent ? "assertive" : "polite"} style={s.texts}>
        {ownHeadline ? (
          <Text maxFontSizeMultiplier={1.4} style={[s.text, { color: ink }]}>
            <Text style={s.lead}>{headline + (body ? "\n" : "")}</Text>
            {body}
          </Text>
        ) : (
          <>
            {!!headline && <Text maxFontSizeMultiplier={1.3} style={[s.lead, { color: ink }]}>{headline}</Text>}
            <Text maxFontSizeMultiplier={1.4} style={[s.text, { color: ink }]}>{body}</Text>
          </>
        )}
      </View>
      {!!actionLabel && !!onAction && (
        <Pressable accessibilityRole="button" accessibilityLabel={actionLabel} onPress={onAction} hitSlop={space.s8} style={[s.pill, { backgroundColor: pill }]}>
          <Text maxFontSizeMultiplier={1.3} style={[s.pillText, { color: ink }]}>{actionLabel}</Text>
        </Pressable>
      )}
      {onClose && (
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onClose} hitSlop={space.s12} style={s.close}>
          <X size={20} color={ink} strokeWidth={2.5} />
        </Pressable>
      )}
      {timed && <Animated.View style={[s.timer, { transform: [{ scaleX: left }] }]} />}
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
  box: { flexDirection: "row", alignItems: "center", gap: space.s12, padding: space.s16, borderRadius: radius.small, borderCurve: "continuous", overflow: "hidden" },
  floating: { position: "absolute", left: space.s12, right: space.s12, ...shadow.itemLight },
  texts: { flex: 1, gap: space.s4 },
  lead: { ...type.fieldLabel },
  text: { ...type.fieldMessage },
  pill: { minHeight: 32, paddingHorizontal: space.s12, borderRadius: radius.pill, borderCurve: "continuous", alignItems: "center", justifyContent: "center" },
  pillText: { ...type.buttonSmall },
  close: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
  timer: { position: "absolute", left: 0, right: 0, bottom: 0, height: 5, backgroundColor: "rgba(0,0,0,0.25)", transformOrigin: "left" },
  outside: { flex: 1 },
});
