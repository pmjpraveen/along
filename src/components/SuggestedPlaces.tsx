import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { createItem } from "../api/itinerary";
import { loadNearby } from "../api/nearbyPlaces";
import type { Nearby } from "../domain/nearbyPlaces";
import { haptic } from "../haptics";
import { Check, Compass } from "../icons";
import { toast } from "../stores/toast";
import { color, mix, radius, space, splitColors, type, track } from "../theme/tokens";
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
        {places?.map((p, i) => {
          const photo = !!p.photo;
          const tint = mix(splitColors[i % splitColors.length], "#ffffff", 0.82);
          return (
            <View key={p.id} style={s.item}>
              <View style={[s.hero, !photo && { backgroundColor: tint }]}>
                {photo
                  ? <Image accessibilityIgnoresInvertColors source={{ uri: p.photo as string }} contentFit="cover" style={s.fill} />
                  : <View style={s.fill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Compass size={72} color={color.paper} strokeWidth={1.25} style={s.bigIcon} /></View>}
                {photo && <View pointerEvents="none" style={s.shade} />}
                <View style={s.chips}>
                  <View style={s.glass}><Text maxFontSizeMultiplier={1.3} style={s.glassText}>{p.km === null ? p.label : p.km < 1 ? "Under 1 km away" : `${p.km} km away`}</Text></View>
                  {added.has(p.id)
                    ? <View accessible accessibilityLabel={`${p.title} added`} style={s.done}><Check size={16} color={color.obsidian} strokeWidth={3} /><Text maxFontSizeMultiplier={1.3} style={s.doneText}>Added</Text></View>
                    : <Pressable accessibilityRole="button" accessibilityLabel={`Add to ${dayLabel}`} accessibilityHint={p.title} disabled={adding !== null} onPress={() => add(p)} hitSlop={space.s8} style={s.add}>
                        <Text maxFontSizeMultiplier={1.3} style={s.addText}>{adding === p.id ? "Adding…" : `Add to ${dayLabel}`}</Text>
                      </Pressable>}
                </View>
                <Text maxFontSizeMultiplier={1.4} style={[s.title, photo ? s.titleOnPhoto : s.titleOnTint]}>{p.title}</Text>
              </View>
              {!!p.summary && <Text numberOfLines={3} maxFontSizeMultiplier={1.4} style={s.summary}>{p.summary}</Text>}
            </View>
          );
        })}
      </View>
    </View>
  );
}

// Photo-led cards: the picture fills the top with the distance and the Add button laid over it, the name sits on the picture, and a short summary
// follows. A place without a photo gets a tinted panel instead, so every card keeps the same shape.
const s = StyleSheet.create({
  heading: { ...type.label, fontSize: 22, lineHeight: 28, letterSpacing: track(22), color: color.obsidian, paddingHorizontal: space.s20, paddingVertical: space.s12 },
  list: { gap: space.s16, paddingHorizontal: space.s20 },
  item: { overflow: "hidden", borderRadius: radius.xLarge, borderCurve: "continuous", backgroundColor: color.paper, borderWidth: 1, borderColor: color.softGrey, boxShadow: "0 12px 24px -16px rgba(0,0,0,0.25)" },
  hero: { height: 220, justifyContent: "space-between", padding: space.s12 },
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  bigIcon: { opacity: 0.9 },
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 130, experimental_backgroundImage: "linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.62))" },
  chips: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s8 },
  glass: { flexShrink: 1, minHeight: 32, paddingHorizontal: space.s12, borderRadius: radius.pill, backgroundColor: "rgba(0,0,0,0.42)", justifyContent: "center" },
  glassText: { ...type.fieldMessage, color: color.paper },
  add: { minHeight: 36, paddingHorizontal: space.s16, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.paper, alignItems: "center", justifyContent: "center" },
  addText: { ...type.buttonSmall, color: color.obsidian },
  done: { flexDirection: "row", alignItems: "center", gap: space.s4, minHeight: 36, paddingHorizontal: space.s12, borderRadius: radius.pill, backgroundColor: color.paper },
  doneText: { ...type.buttonSmall, color: color.obsidian },
  title: { ...type.label, fontSize: 22, lineHeight: 28, letterSpacing: track(22) },
  titleOnPhoto: { color: color.paper, textShadowColor: "rgba(0,0,0,0.35)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  titleOnTint: { color: color.obsidian },
  summary: { ...type.fieldMessage, color: color.charcoal, padding: space.s16 },
});
