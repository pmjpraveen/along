import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { formatMinor } from "../domain/money";
import { color, font, radius, space, type } from "../theme/tokens";

const SHOWN = 3;

// The items read from a bill, one row each with its price. For reading; the split is still worked out from the expense total.
// On the form (collapsible) only the first few show, so Paid by, Date and Split stay close to the amount.
export function BillItems({ items, exponent, code, onClear, collapsible }: { items: { name: string; amountMinor: number }[]; exponent: number; code: string; onClear?: () => void; collapsible?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  const folds = !!collapsible && items.length > SHOWN;
  const count = `${items.length} ${items.length === 1 ? "item" : "items"}`;
  return (
    <View style={s.wrap}>
      <View style={s.headRow}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.head}>{`${count} on the bill`}</Text>
        {onClear && (
          <Pressable accessibilityRole="button" accessibilityLabel="Remove items" onPress={onClear} style={s.remove}>
            <Text maxFontSizeMultiplier={1.3} style={s.link}>Remove</Text>
          </Pressable>
        )}
      </View>
      <View style={s.card}>
        {(folds && !open ? items.slice(0, SHOWN) : items).map((x, i) => (
          <View key={`${x.name}-${i}`} accessible accessibilityLabel={`${x.name}, ${formatMinor(x.amountMinor, exponent, code)}`} style={[s.row, i > 0 && s.line]}>
            <Text maxFontSizeMultiplier={1.4} style={s.name}>{x.name}</Text>
            <Text maxFontSizeMultiplier={1.4} style={s.price}>{formatMinor(x.amountMinor, exponent, code)}</Text>
          </View>
        ))}
        {folds && (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={[s.more, s.line]}>
            <Text maxFontSizeMultiplier={1.3} style={s.link}>{open ? "Show less" : `Show all ${count}`}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: space.s8 },
  headRow: { flexDirection: "row", alignItems: "center", gap: space.s12 },
  head: { ...type.fieldMessage, flex: 1, fontSize: 12, lineHeight: 18, textTransform: "uppercase", fontFamily: font.bold, letterSpacing: 1.5, color: color.charcoal },
  remove: { minHeight: 44, minWidth: 44, justifyContent: "center", alignItems: "flex-end" },
  card: { paddingHorizontal: space.s16, borderRadius: radius.card, borderCurve: "continuous", borderWidth: 1, borderColor: color.borderNeutral },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s16, minHeight: 48, paddingVertical: space.s8 },
  line: { borderTopWidth: 1, borderTopColor: color.borderNeutral },
  name: { ...type.fieldValue, flex: 1, color: color.obsidian },
  price: { ...type.fieldValue, color: color.obsidian, fontVariant: ["tabular-nums"] },
  more: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  link: { ...type.fieldValue, fontFamily: font.semibold, color: color.obsidian },
});
