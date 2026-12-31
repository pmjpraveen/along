import { ReactNode, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { Pressable } from "./Pressable";
import { PassportShine } from "./PassportShine";
import { motion } from "../theme/motion";
import { buttonState, color, radius, space, type } from "../theme/tokens";

export type ButtonType = "primary" | "secondary" | "secondaryNeutral" | "destructive" | "tertiary";
export type ButtonSize = "large" | "medium" | "small";

type Props = {
  label: string; onPress: () => void; type?: ButtonType; size?: ButtonSize; disabled?: boolean; busy?: boolean;
  accessibilityHint?: string; align?: "start" | "center";
  icon?: ReactNode;   // shown before the label; the caller gives it its size and the label's colour
  shine?: number;   // a glint sweeps across the button this many times when it appears (0 or unset: none)
};

// The app's button: five types x three sizes x active/disabled, all pill-shaped. The primary one is the glossy black pill: a lit
// top edge, a thin dark rim and a soft drop shadow, with a brighter fill on hover and a darker one on press.
//   primary    black gradient, white label               secondary / secondaryNeutral   white fill, light grey border
//   destructive  red fill, white label                   tertiary                       no fill, underlined black label
// Disabled: fills fall back to the same #f2f2f2 grey with a Pebble label; tertiary goes to the faint border colour.
// Pressed and hovered (mouse, trackpad) each darken the fill a step (buttonState); the label dips slightly on press too.
// Sizes: large 52 (fills the width), medium 44, small 30. Small and medium keep a 44/48 touch area through hit slop.
export function Button({ label, onPress, type: kind = "primary", size = "large", disabled = false, busy = false, accessibilityHint, align = "start", shine = 0, icon }: Props) {
  const [focused, setFocused] = useState(false);
  const inactive = disabled || busy;
  const box = [
    s.base, sizeBox[size], typeBox[kind],
    disabled && disabledBox[kind],
  ];
  const hugs = size !== "large";
  const glossy = kind === "primary" && !disabled;   // the glossy black pill
  const labelStyle = [
    size === "small" ? type_.small : type_.large,
    { color: disabled ? (kind === "tertiary" ? color.borderNeutral : color.pebble) : kind === "destructive" || kind === "primary" ? color.paper : color.brandBlack },
    kind === "tertiary" && s.underline,
  ];
  const slop = size === "small" ? { top: 7, bottom: 7, left: 8, right: 8 } : size === "medium" && Platform.OS === "android" ? { top: 2, bottom: 2 } : undefined;
  return (
    // Small and medium buttons hug their label; large ones fill the width. The ring is an overlay, so focus never moves the layout.
    <View style={hugs ? { alignSelf: align === "center" ? "center" : "flex-start" } : undefined}>
      {focused && <View testID="focus-ring" pointerEvents="none" style={s.ring} />}
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled, busy }} disabled={inactive} onPress={onPress} hitSlop={slop}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={({ pressed, hovered }) => [...box, glossy && { experimental_backgroundImage: GLOSS[pressed ? "pressed" : hovered ? "hover" : "rest"] }, !glossy && !inactive && (pressed || hovered) && { backgroundColor: buttonState[stateKey(kind)][pressed ? "pressed" : "hover"] }]}>
        {busy ? <ActivityIndicator color={kind === "primary" || kind === "destructive" ? color.paper : color.brandBlack} /> : icon ? <View style={s.withIcon}>{icon}<Text maxFontSizeMultiplier={1.3} style={labelStyle}>{label}</Text></View> : <Text maxFontSizeMultiplier={1.3} style={labelStyle}>{label}</Text>}
        {shine > 0 && !inactive && <View pointerEvents="none" style={s.clipFill}><PassportShine sweeps={shine} restMs={motion.shine.buttonRestMs} sweepMs={motion.shine.buttonSweepMs} still={false} /></View>}
      </Pressable>
    </View>
  );
}

const GLOSS = {
  rest: "linear-gradient(#4f4f4f, #262626 50%, #000000)",
  hover: "linear-gradient(#5e5e5e, #333333 50%, #0f0f0f)",
  pressed: "linear-gradient(#404040, #1c1c1c 50%, #000000)",
} as const;

// The same glossy black for a round icon button that is a primary action (the add and edit circles), so it matches the pill.
export const glossFill = { backgroundColor: color.brandBlack, experimental_backgroundImage: GLOSS.rest } as const;
export const glossPressed = { experimental_backgroundImage: GLOSS.pressed } as const;

const stateKey = (k: ButtonType) => (k === "secondaryNeutral" ? "secondary" : k);

// The three names every screen already uses, now mapped onto the design system.
type Simple = { label: string; onPress: () => void; disabled?: boolean; busy?: boolean };
export const PrimaryButton = (p: Simple) => <Button {...p} type="primary" size="large" />;
export const OutlinedButton = (p: Simple) => <Button {...p} type="secondary" size="large" />;
export const TextButton = (p: Simple) => <Button {...p} type="tertiary" size="medium" align="center" />;

const type_ = { large: type.buttonLarge, small: type.buttonSmall };

const s = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center", borderRadius: radius.pill, borderCurve: "continuous", borderWidth: 1, borderColor: "transparent" },
  // Focus: a 2px ring 2px outside the button.
  ring: { position: "absolute", top: -4, left: -4, right: -4, bottom: -4, borderRadius: radius.pill, borderCurve: "continuous", borderWidth: 2, borderColor: color.brandBlack },
  clipFill: { ...StyleSheet.absoluteFill as object, overflow: "hidden", borderRadius: radius.pill },
  withIcon: { flexDirection: "row", alignItems: "center", gap: space.s8 },
  underline: { textDecorationLine: "underline" },
});

const sizeBox = StyleSheet.create({
  large: { minHeight: 52, paddingHorizontal: space.s24, paddingVertical: 13 },
  medium: { minHeight: Platform.OS === "android" ? 48 : 44, paddingHorizontal: space.s16, paddingVertical: 10 },
  small: { minHeight: 30, paddingHorizontal: space.s12, paddingVertical: 4 },
});

const typeBox = StyleSheet.create({
  primary: { backgroundColor: color.brandBlack },
  secondary: { backgroundColor: color.paper, borderColor: color.outline },
  secondaryNeutral: { backgroundColor: color.paper, borderColor: color.outline },
  destructive: { backgroundColor: color.alarmRed, borderColor: color.alarmRed },
  tertiary: { backgroundColor: "transparent", paddingHorizontal: 2, paddingVertical: 4 },
});

const disabledBox = StyleSheet.create({
  primary: { backgroundColor: color.buttonGrey },
  secondary: { backgroundColor: color.buttonGrey },
  secondaryNeutral: { backgroundColor: color.buttonGrey },
  destructive: { backgroundColor: color.paper, borderColor: color.borderNeutral },
  tertiary: {},
});
