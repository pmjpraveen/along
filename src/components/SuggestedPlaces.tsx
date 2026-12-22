import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { createItem } from "../api/itinerary";
import { loadNearby } from "../api/nearbyPlaces";
import type { Nearby } from "../domain/nearbyPlaces";
import { haptic } from "../haptics";
import { Check, Compass } from "../icons";
import { toast } from "../stores/toast";
import { color, radius, space, type } from "../theme/tokens";
import { Alert } from "./Alert";
import { Button, TextButton } from "./Buttons";
import { Skeleton } from "./Skeleton";

// Shown on a trip with no plans yet: the places to visit near the destination, from its travel guide, each with an Add button that puts it on the
// first day (with its map position). The list stays while the screen is open, so several can be added one after another.
export function SuggestedPlaces({ tripId, destination, day, dayLabel, onAdded }: { tripId: string; destination: string; day: string; dayLabel: string; onAdded: () => void }) {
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
    });
    return () => { live = false; };
  }, [destination, reload]);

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
    <View style={s.wrap}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.heading}>Places to visit near {destination.split(",")[0]}</Text>
      {error && <><Alert variant="negative">{error}</Alert><TextButton label="Try again" onPress={() => setReload((n) => n + 1)} /></>}
      {!error && places === null && <Skeleton label="Finding places to visit" variant="list" />}
      {places?.map((p) => (
        <View key={p.id} style={s.card}>
          {p.photo ? <Image accessibilityIgnoresInvertColors source={{ uri: p.photo }} contentFit="cover" style={s.photo} />
            : <View style={[s.photo, s.noPhoto]}><Compass size={28} color={color.charcoal} strokeWidth={1.75} /></View>}
          <View style={s.text}>
            <Text maxFontSizeMultiplier={1.3} style={s.title}>{p.title}</Text>
            {!!p.summary && <Text numberOfLines={3} maxFontSizeMultiplier={1.3} style={s.summary}>{p.summary}</Text>}
            {added.has(p.id)
              ? <View accessible accessibilityLabel={`${p.title} added`} style={s.done}><Check size={16} color={color.obsidian} strokeWidth={3} /><Text style={s.doneText}>Added</Text></View>
              : <Button label={adding === p.id ? "Adding…" : `Add to ${dayLabel}`} onPress={() => add(p)} type="secondaryNeutral" size="small" disabled={adding !== null} align="start" />}
          </View>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: space.s12, paddingHorizontal: space.s20, paddingTop: space.s8 },
  heading: { ...type.label, color: color.obsidian },
  card: { flexDirection: "row", gap: space.s12, padding: space.s8, borderRadius: radius.tile, borderCurve: "continuous", backgroundColor: color.softGrey },
  photo: { width: 96, height: 96, borderRadius: radius.card, borderCurve: "continuous" },
  noPhoto: { backgroundColor: color.paper, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: space.s4, alignItems: "flex-start", paddingVertical: space.s4, paddingRight: space.s4 },
  title: { ...type.label, color: color.obsidian },
  summary: { ...type.fieldMessage, color: color.charcoal },
  done: { flexDirection: "row", alignItems: "center", gap: space.s4, minHeight: 30, marginTop: space.s4 },
  doneText: { ...type.buttonSmall, color: color.obsidian },
});
