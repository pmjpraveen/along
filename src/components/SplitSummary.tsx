import { StyleSheet, Text, View } from "react-native";
import { color, radius, space, type, splitColors } from "../theme/tokens";

export type SplitPart = { id: string; name: string; weight: number };

// The card above the people in a split: a plain-words line ("Left to assign ₹120.00", "Total shares 5 shares", "Each person pays ₹500.00"), then a bar
// with one coloured segment per person, sized by what they take (grey for what is still unassigned), and a legend naming each colour.
// `total` is what the bar stands for; weights beyond it are squeezed in proportion.
export function SplitSummary({ label, value, parts, total, accessibilityLabel, flat }: { label: string; value: string; parts: SplitPart[]; total: number; accessibilityLabel?: string; flat?: boolean }) {
  const used = parts.reduce((t, p) => t + p.weight, 0);
  const left = Math.max(total - used, 0);
  return (
    <View accessible accessibilityLabel={accessibilityLabel ?? `${label} ${value}`} style={[s.card, flat && s.flat]}>
      <View style={s.head}>
        <Text maxFontSizeMultiplier={1.4} style={s.label}>{label}</Text>
        <Text maxFontSizeMultiplier={1.4} style={s.value}>{value}</Text>
      </View>
      <View style={s.bar}>
        {parts.filter((p) => p.weight > 0).map((p) => <View key={p.id} style={{ flex: p.weight, backgroundColor: splitColors[parts.indexOf(p) % splitColors.length], borderRadius: radius.pill }} />)}
        {left > 0 && <View style={{ flex: left, backgroundColor: color.inputBorder, borderRadius: radius.pill }} />}
      </View>
      <View style={s.legend}>
        {parts.map((p, i) => (
          <View key={p.id} style={s.key}>
            <View style={[s.dot, { backgroundColor: splitColors[i % splitColors.length] }]} />
            <Text maxFontSizeMultiplier={1.4} style={s.keyText}>{p.name}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { gap: space.s12, padding: space.s16, borderRadius: radius.tile, borderCurve: "continuous", backgroundColor: color.softGrey },
  flat: { padding: 0, backgroundColor: "transparent" },
  head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space.s12 },
  label: { ...type.fieldValue, flexShrink: 1, color: color.charcoal },
  value: { ...type.label, color: color.obsidian, fontVariant: ["tabular-nums"] },
  bar: { flexDirection: "row", gap: space.s4, height: 8 },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: space.s16, rowGap: space.s4 },
  key: { flexDirection: "row", alignItems: "center", gap: space.s4 },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  keyText: { ...type.fieldMessage, color: color.charcoal },
});
