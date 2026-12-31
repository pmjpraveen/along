import { StyleSheet, Text, View } from "react-native";

import { LucideProps } from "../icons";
import { color, radius, space, type } from "../theme/tokens";
import { Pressable } from "./Pressable";

type Action = { label: string; onPress: () => void };
type Props = { icon: (props: LucideProps) => React.ReactNode; title: string; body: string; actions?: Action[] };

// A screen with nothing on it yet: an icon in a ringed black disc, a headline, one or two lines, and a small grey pill for what to do next.
export function EmptyState({ icon: Icon, title, body, actions }: Props) {
  return (
    <View style={s.wrap}>
      <View style={s.disc} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon size={24} color={color.paper} strokeWidth={2} />
      </View>
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.title}>{title}</Text>
      <Text maxFontSizeMultiplier={1.4} style={s.body}>{body}</Text>
      {actions?.map((a) => (
        <Pressable key={a.label} accessibilityRole="button" accessibilityLabel={a.label} onPress={a.onPress} hitSlop={space.s8} style={s.pill}>
          <Text maxFontSizeMultiplier={1.3} style={s.pillText}>{a.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: "center", gap: space.s12, paddingVertical: space.s48, paddingHorizontal: space.s16 },
  disc: { width: 56, height: 56, borderRadius: radius.pill, backgroundColor: color.brandBlack, borderWidth: 3, borderColor: color.outline, alignItems: "center", justifyContent: "center", marginBottom: space.s8 },
  title: { ...type.label, fontSize: 18, lineHeight: 24, textAlign: "center", color: color.obsidian },
  body: { ...type.fieldMessage, textAlign: "center", color: color.obsidian, maxWidth: 280 },
  pill: { minHeight: 36, paddingHorizontal: space.s16, marginTop: space.s4, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.softGreyDeep, alignItems: "center", justifyContent: "center" },
  pillText: { ...type.buttonSmall, color: color.obsidian },
});
