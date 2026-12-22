import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { createItem, loadItinerary } from "../../../src/api/itinerary";
import { loadNearby } from "../../../src/api/nearbyPlaces";
import { loadTripStatus } from "../../../src/api/trips";
import { Alert } from "../../../src/components/Alert";
import { Button } from "../../../src/components/Buttons";
import { Pressable } from "../../../src/components/Pressable";
import { Skeleton } from "../../../src/components/Skeleton";
import { tripDays } from "../../../src/domain/itinerary";
import { Kind, Nearby } from "../../../src/domain/nearbyPlaces";
import { short } from "../../../src/domain/trip";
import { haptic } from "../../../src/haptics";
import { Check, Compass, Utensils, X } from "../../../src/icons";
import { toast } from "../../../src/stores/toast";
import { color, radius, space, type } from "../../../src/theme/tokens";

// Places to visit and places to eat for the trip's destination, from its Wikivoyage travel guide. Pick the day, then "Add" puts a place on it (with its map position). Nothing is added until you tap Add.
export default function Places() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [spots, setSpots] = useState<string[]>([]);   // the trip's places: the main destination, then any others
  const [spot, setSpot] = useState(0);
  const [kind, setKind] = useState<Kind>("see");
  const destination = spots[spot] ?? "";
  const [days, setDays] = useState<string[]>([]);
  const [day, setDay] = useState("");
  const [places, setPlaces] = useState<Nearby[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState<string | null>(null);

  const [reload, setReload] = useState(0);
  useEffect(() => {
    let live = true;
    (async () => {
      setError(null); setPlaces(null);
      const place = spots[spot];
      if (!place) {
        const [t, it] = await Promise.all([loadTripStatus(id), loadItinerary(id)]);
        if (!live) return;
        if (!t.ok || !it.ok) return setError("Couldn't load this trip. Try again.");
        const all = tripDays(it.trip.start_date, it.trip.end_date);
        setDays(all); setDay((d) => d || all[0] || "");
        return setSpots([t.destination, ...t.moreDestinations]);
      }
      const r = await loadNearby(place, kind);
      if (!live) return;
      if (!r.ok) return setError(r.message);
      setPlaces(r.places);
    })();
    return () => { live = false; };
  }, [id, spots, spot, kind, reload]);
  const load = () => setReload((n) => n + 1);

  const add = async (p: Nearby) => {
    if (adding || added.has(p.id) || !day) return;
    setAdding(p.id);
    const r = await createItem({ tripId: id, title: p.title, type: "place", day, startTime: null, participantIds: [], location: { text: p.title, url: null, place: p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng, name: p.title } : null }, description: `${p.summary}\n\nFrom ${p.source}` });
    setAdding(null);
    if (!r.ok) return toast(r.message);
    haptic.success();
    setAdded((a) => new Set(a).add(p.id));
    toast(`Added to ${short(day)}`);
  };

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={s.content}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={space.s4} style={s.close}>
          <X size={22} color={color.iconInk} strokeWidth={2} />
        </Pressable>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={s.heading}>{kind === "see" ? "Places to visit" : "Places to eat"}</Text>
        {destination ? <Text style={s.help}>Near {destination}. Pick a day, then add the ones you like.</Text> : null}

        <View style={s.tabs}>
          {(["see", "eat"] as const).map((k) => (
            <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: k === kind }} onPress={() => { setKind(k); setPlaces(null); }} style={[s.chip, k === kind && s.chipOn]}>
              <Text style={[s.chipText, k === kind && s.chipTextOn]}>{k === "see" ? "Places to visit" : "Restaurants"}</Text>
            </Pressable>
          ))}
        </View>
        {spots.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.days}>
            {spots.map((p, i) => (
              <Pressable key={p} accessibilityRole="button" accessibilityState={{ selected: i === spot }} accessibilityLabel={`Places near ${p}`} onPress={() => { setSpot(i); setPlaces(null); }} style={[s.chip, i === spot && s.chipOn]}>
                <Text style={[s.chipText, i === spot && s.chipTextOn]}>{p.split(",")[0]}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
        {days.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.days}>
            {days.map((d, i) => (
              <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: d === day }} accessibilityLabel={`Day ${i + 1}, ${short(d)}`} onPress={() => setDay(d)} style={[s.chip, d === day && s.chipOn]}>
                <Text style={[s.chipText, d === day && s.chipTextOn]}>{`Day ${i + 1}`}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {error && <><Alert variant="negative">{error}</Alert><Button label="Try again" onPress={load} type="secondaryNeutral" size="medium" /></>}
        {!error && places === null && <Skeleton label={kind === "see" ? "Finding places to visit" : "Finding restaurants"} variant="list" />}
        {places?.length === 0 && <Text style={s.help}>{`We couldn't find ${kind === "see" ? "places to visit" : "restaurants"} in the travel guide for ${destination}. You can still add your own from Add > Itinerary item.`}</Text>}
        {places?.map((p) => (
          <View key={p.id} style={s.card}>
            {p.photo ? <Image accessibilityIgnoresInvertColors source={{ uri: p.photo }} contentFit="cover" style={s.photo} />
              : <View style={[s.photo, s.noPhoto]}>{p.kind === "eat" ? <Utensils size={28} color={color.charcoal} strokeWidth={1.75} /> : <Compass size={28} color={color.charcoal} strokeWidth={1.75} />}</View>}
            <View style={s.text}>
              <Text style={s.title}>{p.title}</Text>
              <Text style={s.meta}>{p.km === null ? p.label : `${p.label} · ${p.km < 1 ? "under 1 km away" : `${p.km} km away`}`}</Text>
              {!!p.summary && <Text numberOfLines={4} style={s.summary}>{p.summary}</Text>}
              <Pressable accessibilityRole="link" accessibilityLabel={`See ${p.title} on ${p.source}`} onPress={() => Linking.openURL(p.url)} hitSlop={space.s8}><Text style={s.credit}>{`From ${p.source}${p.photo ? " · Photo: Wikimedia" : ""}`}</Text></Pressable>
              {added.has(p.id)
                ? <View accessible accessibilityLabel={`${p.title} added`} style={s.done}><Check size={16} color={color.obsidian} strokeWidth={3} /><Text style={s.doneText}>Added</Text></View>
                : <Button label={adding === p.id ? "Adding…" : `Add to ${day ? short(day) : "trip"}`} onPress={() => add(p)} type="secondaryNeutral" size="small" disabled={!day || adding !== null} align="start" />}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  content: { paddingHorizontal: space.s20, paddingTop: space.s20, paddingBottom: space.s32, gap: space.s16 },
  close: { width: 44, height: 44, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.softGrey, alignItems: "center", justifyContent: "center" },
  heading: { ...type.sheetTitle, color: color.obsidian },
  help: { ...type.body, color: color.charcoal },
  tabs: { flexDirection: "row", gap: space.s8 },
  days: { gap: space.s8, paddingVertical: space.s4 },
  chip: { minHeight: 44, paddingHorizontal: space.s16, borderRadius: radius.pill, backgroundColor: color.softGrey, alignItems: "center", justifyContent: "center" },
  chipOn: { backgroundColor: color.brandBlack },
  chipText: { ...type.buttonSmall, color: color.obsidian },
  chipTextOn: { color: color.paper },
  card: { flexDirection: "row", gap: space.s12, paddingVertical: space.s8 },
  photo: { width: 96, height: 96, borderRadius: radius.card, borderCurve: "continuous" },
  noPhoto: { backgroundColor: color.softGrey, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: space.s4, alignItems: "flex-start" },
  title: { ...type.label, color: color.obsidian },
  meta: { ...type.fieldMessage, color: color.charcoal },
  summary: { ...type.fieldMessage, color: color.charcoal },
  credit: { ...type.fieldMessage, color: color.charcoal, textDecorationLine: "underline" },
  done: { flexDirection: "row", alignItems: "center", gap: space.s4, minHeight: 30, marginTop: space.s4 },
  doneText: { ...type.buttonSmall, color: color.obsidian },
});
