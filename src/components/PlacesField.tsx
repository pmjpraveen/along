import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { X } from "../icons";
import { color, radius, space, type } from "../theme/tokens";
import { PlaceSearchField } from "./PlaceSearchField";
import { Pressable } from "./Pressable";
import { FieldMessage } from "./TextField";

export const MAX_PLACES = 6;   // the main destination and up to five more
export const nameOf = (p: { title: string; subtitle: string }) => (p.subtitle ? `${p.title}, ${p.subtitle.split(", ").pop()}` : p.title);

// A trip's places: the search stays on top, and each place picked becomes a chip below it. The first chip is the main destination; tapping a chip
// removes it. onChange gets the places and the text typed so far, so a screen can still take a typed place while nothing has been picked.
export function PlacesField({ places, onChange, status, message }: { places: string[]; onChange: (places: string[], typed: string) => void; status?: "error"; message?: string }) {
  const [query, setQuery] = useState("");
  return (
    <View style={s.wrap}>
      <PlaceSearchField label="Location" placeholder="Search a city or place" value={query} autoCapitalize="words" status={status} message={message}
        onChangeText={(v) => { setQuery(v); onChange(places, v); }}
        onPick={(p) => { const n = nameOf(p); setQuery(""); onChange(places.some((x) => x.toLowerCase() === n.toLowerCase()) ? places : [...places, n].slice(0, MAX_PLACES), ""); }} />
      {places.length > 0 && (
        <View style={s.field}>
          <View style={s.chips}>
            {places.map((m, i) => (
              <Pressable key={m} accessibilityRole="button" accessibilityLabel={`Remove ${m}${i === 0 ? ", main destination" : ""}`} onPress={() => onChange(places.filter((x) => x !== m), query)} style={[s.chip, i === 0 && s.chipMain]}>
                <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={[s.chipText, i === 0 && s.chipTextMain]}>{m.split(",")[0]}</Text>
                <X size={16} color={i === 0 ? color.paper : color.iconInk} strokeWidth={2} />
              </Pressable>
            ))}
          </View>
          <FieldMessage>{places.length > 1 ? "The first place is the main destination. Tap a place to remove it. Search to add more." : "Search to add more places. Tap a place to remove it."}</FieldMessage>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: space.s20 },
  field: { gap: space.s8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s8 },
  chip: { flexDirection: "row", alignItems: "center", gap: space.s8, minHeight: 44, maxWidth: "100%", paddingHorizontal: space.s16, borderRadius: radius.pill, backgroundColor: color.softGrey },
  chipMain: { backgroundColor: color.brandBlack },
  chipText: { ...type.buttonSmall, color: color.obsidian, flexShrink: 1 },
  chipTextMain: { color: color.paper },
});
