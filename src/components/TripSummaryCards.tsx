import { StyleSheet, Text, View } from "react-native";
import type { TripSummary } from "../api/passport";
import { formatMinor } from "../domain/money";
import { color, font, radius, space, track, type } from "../theme/tokens";

// The trip at a glance before completing it, laid out like the payment sheet: the total in the middle, then who came, what was planned and
// what is still to settle as rows of one outlined card.
export function TripSummaryCards({ summary }: { summary: TripSummary }) {
  const money = (minor: number) => formatMinor(minor, summary.exponent, summary.currency);
  const rows = [
    `${summary.people} ${summary.people === 1 ? "person" : "people"}`,
    `${summary.activities} ${summary.activities === 1 ? "activity" : "activities"} planned`,
    summary.outstanding_minor === 0 ? "Everyone's settled up." : `${money(summary.outstanding_minor)} still to settle`,
  ];
  return (
    <>
      <View accessible style={s.hero}>
        <Text maxFontSizeMultiplier={1.15} numberOfLines={1} adjustsFontSizeToFit style={s.amount}>{money(summary.total_spend_minor)}</Text>
        <Text maxFontSizeMultiplier={1.4} style={s.label}>Total spent</Text>
      </View>
      <View style={s.card}>
        {rows.map((text, i) => (
          <View key={i}>
            {i > 0 && <View style={s.hair} />}
            <View style={s.row}><Text maxFontSizeMultiplier={1.4} style={s.value}>{text}</Text></View>
          </View>
        ))}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: "center", gap: space.s4, paddingVertical: space.s16 },
  amount: { ...type.display, fontSize: 40, lineHeight: 52, letterSpacing: track(40), color: color.brandBlack, fontVariant: ["tabular-nums"] },
  label: { ...type.fieldValue, color: color.slate },
  card: { borderRadius: radius.card, borderCurve: "continuous", borderWidth: 1, borderColor: color.borderNeutral, overflow: "hidden" },
  row: { minHeight: 56, justifyContent: "center", paddingHorizontal: space.s16, paddingVertical: space.s8 },
  hair: { height: 1, backgroundColor: color.borderNeutral, marginHorizontal: space.s16 },
  value: { ...type.fieldValue, fontFamily: font.medium, color: color.obsidian, fontVariant: ["tabular-nums"] },
});
