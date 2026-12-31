import { BedDouble, Car, Compass, Fuel, Receipt, ShoppingBag, ShoppingBasket, Ticket, Utensils } from "../glyphs";
import { StyleSheet, View } from "react-native";
import { categoryColors, color, radius } from "../theme/tokens";

const ICON = { food: Utensils, stay: BedDouble, transport: Car, activities: Compass, shopping: ShoppingBag, tickets: Ticket, groceries: ShoppingBasket, fuel: Fuel, other: Receipt } as const;

// The circle at the start of an expense row, with an icon for its category (a plain receipt when it has none). With `tinted` it is a pale
// wash of the category's colour with the icon in a darker shade; otherwise grey, or white with `onGrey` for use on a grey card.
export function CategoryIcon({ category, size = 40, onGrey, tinted }: { category?: string; size?: number; onGrey?: boolean; tinted?: boolean }) {
  const tone = categoryColors[(category ?? "other") as keyof typeof categoryColors] ?? categoryColors.other;
  const Icon = ICON[(category as keyof typeof ICON) ?? "other"] ?? Receipt;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.circle, onGrey && s.white, tinted && { backgroundColor: tone.pale }, { width: size, height: size }]}>
      <Icon size={22} color={tinted ? tone.ink : color.iconInk} strokeWidth={1.75} />
    </View>
  );
}

const s = StyleSheet.create({
  white: { backgroundColor: color.paper },
  circle: { borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.softGrey, alignItems: "center", justifyContent: "center" },
});
