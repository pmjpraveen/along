import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { createItem } from "../api/itinerary";
import { loadNearby } from "../api/nearbyPlaces";
import type { Nearby } from "../domain/nearbyPlaces";
import { haptic } from "../haptics";
import { Check, Compass } from "../icons";
import { toast } from "../stores/toast";
import { color, radius, space, type, track } from "../theme/tokens";
import { Alert } from "./Alert";
import { TextButton } from "./Buttons";
import { Pressable } from "./Pressable";
import { Skeleton } from "./Skeleton";

// Shown on a trip with no plans yet: the places to visit near the destination, from its travel guide, each with an Add button that puts it on the
// first day (with its map position). The list stays while the screen is open, so several can be added one after another.
export function SuggestedPlaces({ tripId, destination, day, dayLabel, onAdded, onShown }: { tripId: string; destination: string; day: string; dayLabel: string; onAdded: () => void; onShown?: (shown: boolean) => void }) {
  const [places, setPlaces] = useState<Nearby[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    setError(null); setPlaces(null);
    loadNearby(destination, "see").then((r) => {
      if (!live) return;
      if (r.ok) setPlaces(r.places); else setError(r.message);
      onShown?.(r.ok && r.places.length > 0);
    });
    return () => { live = false; };
  }, [destination, reload]);   // eslint-disable-line react-hooks/exhaustive-deps

  const add = async (p: Nearby) => {
    if (adding || added.has(p.id)) return;
    setAdding(p.id);
    const r = await createItem({ tripId, title: p.title, type: "place", day, startTime: null, participantIds: [], location: { text: p.title, url: null, place: p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng, name: p.title } : null }, description: p.summary });
    setAdding(null);
    if (!r.ok) return toast(r.message);
    haptic.success();
    setAdded((a) => new Set(a).add(p.id));
    toast(`Added to ${dayLabel}`);
    onAdded();
  };

  if (places?.length === 0) return null;
  return (
    <View>
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.heading}>Places to visit near {destination.split(",")[0]}</Text>
      <View style={s.list}>
        {error && <><Alert variant="negative">{error}</Alert><TextButton label="Try again" onPress={() => setReload((n) => n + 1)} /></>}
        {!error && places === null && <Skeleton label="Finding places to visit" variant="list" />}
        {places?.map((p) => (
          <View key={p.id} style={s.item}>
            <View style={s.head}>
              <Text maxFontSizeMultiplier={1.3} style={s.meta}>{p.km === null ? p.label : p.km < 1 ? "Under 1 km away" : `${p.km} km away`}</Text>
              {added.has(p.id)
                ? <View accessible accessibilityLabel={`${p.title} added`} style={s.done}><Check size={16} color={color.obsidian} strokeWidth={3} /><Text maxFontSizeMultiplier={1.3} style={s.doneText}>Added</Text></View>
                : <Pressable accessibilityRole="button" accessibilityLabel={`Add to ${dayLabel}`} accessibilityHint={p.title} disabled={adding !== null} onPress={() => add(p)} hitSlop={space.s8} style={s.add}>
                    <Text maxFontSizeMultiplier={1.3} style={s.addText}>{adding === p.id ? "Adding…" : `Add to ${dayLabel}`}</Text>
                  </Pressable>}
            </View>
            <View style={s.card}>
              {p.photo ? <Image accessibilityIgnoresInvertColors source={{ uri: p.photo }} contentFit="cover" style={s.photo} />
                : <View style={[s.photo, s.noPhoto]}><Compass size={28} color={color.charcoal} strokeWidth={1.75} /></View>}
              <View style={s.text}>
                <Text maxFontSizeMultiplier={1.4} style={s.title}>{p.title}</Text>
                {!!p.summary && <Text numberOfLines={4} maxFontSizeMultiplier={1.4} style={s.summary}>{p.summary}</Text>}
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

// The same card as a plan in the itinerary: a grey card with a line on top, and the white card inside it.
const s = StyleSheet.create({
  heading: { ...type.label, fontSize: 22, lineHeight: 28, letterSpacing: track(22), color: color.obsidian, paddingHorizontal: space.s20, paddingVertical: space.s12 },
  list: { gap: space.s8, paddingHorizontal: space.s20 },
  item: { borderRadius: radius.tile, borderCurve: "continuous", backgroundColor: color.softGrey, padding: space.s4 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingRight: space.s8 },
  meta: { ...type.fieldMessage, color: color.obsidian, paddingHorizontal: space.s12, paddingVertical: space.s8 },
  add: { minHeight: 32, paddingHorizontal: space.s12, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.paper, alignItems: "center", justifyContent: "center" },
  addText: { ...type.buttonSmall, color: color.obsidian },
  done: { flexDirection: "row", alignItems: "center", gap: space.s4, minHeight: 32, paddingHorizontal: space.s8 },
  doneText: { ...type.buttonSmall, color: color.obsidian },
  card: { flexDirection: "row", gap: space.s12, padding: space.s16, overflow: "hidden", borderRadius: radius.card + space.s4, borderCurve: "continuous", backgroundColor: color.paper },
  photo: { width: 88, height: 88, borderRadius: radius.input, borderCurve: "continuous" },
  noPhoto: { backgroundColor: color.softGrey, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: space.s4 },
  title: { ...type.label, fontSize: 17, letterSpacing: track(17), color: color.obsidian },
  summary: { ...type.fieldMessage, color: color.charcoal },
});
