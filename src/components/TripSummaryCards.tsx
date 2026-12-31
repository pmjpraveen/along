import { StyleSheet, Text, View } from "react-native";
import type { TripSummary } from "../api/passport";
import { formatMinor } from "../domain/money";
import { Check, Scale } from "../icons";
import { color, font, radius, space, track, type } from "../theme/tokens";

// The trip at a glance, before completing it and on the completed trip page: the total in the middle, how many came and how much was planned
// as two number tiles, then where settling up stands.
export function TripSummaryCards({ summary }: { summary: TripSummary }) {
  const money = (minor: number) => formatMinor(minor, summary.exponent, summary.currency);
  const settled = summary.outstanding_minor === 0;
  const tiles = [
    { n: summary.people, label: summary.people === 1 ? "person" : "people" },
    { n: summary.activities, label: `${summary.activities === 1 ? "activity" : "activities"} planned` },
  ];
  const Icon = settled ? Check : Scale;
  return (
    <>
      <View accessible style={s.hero}>
        <Text maxFontSizeMultiplier={1.15} numberOfLines={1} adjustsFontSizeToFit style={s.amount}>{money(summary.total_spend_minor)}</Text>
        <Text maxFontSizeMultiplier={1.4} style={s.label}>Total spent</Text>
      </View>
      <View style={s.tiles}>
        {tiles.map((t) => (
          <View key={t.label} accessible accessibilityLabel={`${t.n} ${t.label}`} style={s.tile}>
            <Text maxFontSizeMultiplier={1.3} style={s.number}>{t.n}</Text>
            <Text maxFontSizeMultiplier={1.4} style={s.label}>{t.label}</Text>
          </View>
        ))}
      </View>
      <View accessible accessibilityLabel={settled ? "Everyone's settled up." : `${money(summary.outstanding_minor)} still to settle`} style={s.settle}>
        <Icon size={20} color={color.iconInk} strokeWidth={1.75} />
        <Text maxFontSizeMultiplier={1.4} style={s.settleText}>{settled ? "Everyone's settled up." : "Still to settle"}</Text>
        {!settled && <Text maxFontSizeMultiplier={1.4} style={s.settleAmount}>{money(summary.outstanding_minor)}</Text>}
      </View>
    </>
  );
}

const card = { borderRadius: radius.card, borderCurve: "continuous", borderWidth: 1, borderColor: color.borderNeutral } as const;

const s = StyleSheet.create({
  hero: { alignItems: "center", gap: space.s4, paddingVertical: space.s16 },
  amount: { ...type.display, fontSize: 40, lineHeight: 52, letterSpacing: track(40), color: color.brandBlack, fontVariant: ["tabular-nums"] },
  label: { ...type.fieldValue, color: color.slate },
  tiles: { flexDirection: "row", gap: space.s12 },
  tile: { ...card, flex: 1, alignItems: "center", gap: space.s4, padding: space.s16 },
  number: { ...type.pageTitle, color: color.brandBlack, fontVariant: ["tabular-nums"] },
  settle: { ...card, flexDirection: "row", alignItems: "center", gap: space.s12, minHeight: 56, paddingHorizontal: space.s16, paddingVertical: space.s8 },
  settleText: { ...type.fieldValue, flex: 1, color: color.obsidian },
  settleAmount: { ...type.label, fontFamily: font.semibold, color: color.obsidian, fontVariant: ["tabular-nums"] },
});
