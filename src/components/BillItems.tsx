import { StyleSheet, Text, View } from "react-native";
import { formatMinor } from "../domain/money";
import { color, font, radius, space, type } from "../theme/tokens";
import { TextButton } from "./Buttons";

// The items read from a bill, one row each with its price. For reading; the split is still worked out from the expense total.
export function BillItems({ items, exponent, code, onClear }: { items: { name: string; amountMinor: number }[]; exponent: number; code: string; onClear?: () => void }) {
  if (!items.length) return null;
  return (
    <View style={s.wrap}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.head}>{`Items on the bill · ${items.length}`}</Text>
      {items.map((x, i) => (
        <View key={`${x.name}-${i}`} accessible accessibilityLabel={`${x.name}, ${formatMinor(x.amountMinor, exponent, code)}`} style={s.row}>
          <Text maxFontSizeMultiplier={1.4} style={s.name}>{x.name}</Text>
          <Text maxFontSizeMultiplier={1.4} style={s.price}>{formatMinor(x.amountMinor, exponent, code)}</Text>
        </View>
      ))}
      {onClear && <TextButton label="Remove items" onPress={onClear} />}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: space.s8, padding: space.s16, borderRadius: radius.card, borderCurve: "continuous", borderWidth: 1, borderColor: color.outline },
  head: { ...type.fieldValue, fontFamily: font.semibold, color: color.obsidian },
  row: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: space.s16, minHeight: 32 },
  name: { ...type.label, flex: 1, color: color.obsidian },
  price: { ...type.label, color: color.slate, fontVariant: ["tabular-nums"] },
});
