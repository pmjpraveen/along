import { ReactNode, useEffect, useState } from "react";

import { StyleSheet, Text, View } from "react-native";
import { Pressable } from "./Pressable";
import { CircleAlert, CircleCheck, CircleX, Info, X } from "../icons";
import { color, radius, space, type } from "../theme/tokens";
import { Button } from "./Buttons";
import { ErrorBanner } from "./ErrorBanner";

export type AlertVariant = "neutral" | "positive" | "negative" | "warning" | "critical";

// The alert icons: a filled disc with a glyph in the variant's colours (Lucide's circle icons, filled so the disc is solid).
// "critical" is the banner's icon: a white disc with a red exclamation mark, for use on the red background.
export function AlertIcon({ variant, size = 32 }: { variant: AlertVariant; size?: number }) {
  const fill = { neutral: color.charcoal, positive: color.positive, negative: color.alarmRed, warning: color.warning, critical: color.paper }[variant];
  const mark = variant === "critical" ? color.alarmRed : variant === "warning" ? color.obsidian : color.paper;
  const Glyph = { neutral: Info, positive: CircleCheck, negative: CircleX, warning: CircleAlert, critical: CircleAlert }[variant];
  return <Glyph size={size} color={mark} fill={fill} strokeWidth={2} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
}

type Props = {
  variant?: AlertVariant;
  title?: string;                       // bold first line (used by the critical banner)
  children: ReactNode;
  actionLabel?: string; onAction?: () => void; actionKind?: "button" | "link";
  onDismiss?: () => void;
  persist?: boolean;                    // an error that stays on the page until the problem is dealt with (a failed load that offers Retry)
  inline?: boolean;                     // a check on what was typed: the banner sits in the page, not over it
  onClose?: () => void;                 // the error sheet has closed; clear the message so the same one can show again
};

// Alert from the design system.
//   Simple (no action, no title): a white outlined box, icon and one line of 16/24 text.
//   With an action or dismiss: a card, radius 10, icon at the top, 14/22 Charcoal text, then a small button or an underlined link,
//     and a 24pt circular dismiss control at the top right.
//   A plain negative or warning alert is ErrorBanner: a solid red or yellow block.
//   Critical: a red banner (radius 10) with a white icon, a semibold white title, white text and a white small button.
// Meaning never rests on colour alone: the icon shape and the words say it.
export function Alert({ variant = "neutral", title, children, actionLabel, onAction, actionKind = "button", onDismiss, persist, inline, onClose }: Props) {
  const critical = variant === "critical";
  const urgent = variant === "negative" || variant === "warning" || critical;
  const card = critical || !!actionLabel || !!onDismiss || !!title;
  const hasAction = !!actionLabel && !!onAction;

  // A new message shows again after an earlier one has closed.
  const [gone, setGone] = useState(false);
  useEffect(() => setGone(false), [variant, children, persist, inline]);
  if (gone) return null;

  // Errors and warnings are the solid banner. A failed action floats over the screen; a failed load or a check on what was typed sits in
  // the page. Errors close themselves unless `persist`.
  if ((variant === "negative" || variant === "warning") && !card) {
    const error = variant === "negative";
    return (
      <ErrorBanner warning={!error} floating={error && !persist && !inline}
        onClose={error && !persist ? () => { setGone(true); onClose?.(); } : undefined}>{children}</ErrorBanner>
    );
  }

  return (
    <View accessible={!hasAction && !onDismiss} accessibilityRole={urgent ? "alert" : undefined} accessibilityLiveRegion={urgent ? "assertive" : "polite"}
      style={[s.box, card ? s.card : s.pill, critical && s.criticalBox]}>
      <AlertIcon variant={variant} />
      <View style={[s.content, card && s.contentCard]}>
        <View style={s.texts}>
          {title && <Text maxFontSizeMultiplier={1.4} style={[s.title, critical && s.onRed]}>{title}</Text>}
          <Text maxFontSizeMultiplier={1.4} style={[card && !critical ? s.cardText : s.text, critical && [s.text, s.onRed]]}>{children}</Text>
        </View>
        {hasAction && (
          critical
            ? <Button label={actionLabel} onPress={onAction} type="destructive" size="small" />
            : <Button label={actionLabel} onPress={onAction} type={actionKind === "link" ? "tertiary" : "secondaryNeutral"} size="small" />
        )}
      </View>
      {onDismiss && !critical && (
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onDismiss} hitSlop={12} style={s.dismiss}>
          <X size={22} color={color.iconInk} strokeWidth={2.5} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: "row", gap: space.s16, padding: space.s16, backgroundColor: color.paper, borderWidth: 1, borderColor: color.outline },
  pill: { alignItems: "center", borderRadius: radius.card, borderCurve: "continuous"},
  card: { alignItems: "flex-start", borderRadius: radius.card, borderCurve: "continuous"},
  criticalBox: { backgroundColor: color.alarmRed, borderColor: color.alarmRed, borderRadius: radius.small },
  content: { flex: 1, gap: space.s8 },
  contentCard: { justifyContent: "center" },
  texts: { gap: space.s8 },
  text: { ...type.fieldValue, color: color.obsidian },
  cardText: { ...type.fieldMessage, color: color.charcoal },
  title: { ...type.buttonLarge, color: color.obsidian },
  onRed: { color: color.paper },
  dismiss: { width: 24, height: 24, borderRadius: radius.pill, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: color.buttonGrey },
});
