import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { createItem, deleteItem, loadItinerary } from "../../../src/api/itinerary";
import { loadNearby } from "../../../src/api/nearbyPlaces";
import { loadTripStatus } from "../../../src/api/trips";
import { Alert } from "../../../src/components/Alert";
import { BottomSheet, SheetRows } from "../../../src/components/BottomSheet";
import { Button, TextButton } from "../../../src/components/Buttons";
import { ListItem } from "../../../src/components/ListItem";
import { Chip } from "../../../src/components/Chip";
import { SegmentedControl } from "../../../src/components/SegmentedControl";
import { Pressable } from "../../../src/components/Pressable";
import { Skeleton } from "../../../src/components/Skeleton";
import { tripDays } from "../../../src/domain/itinerary";
import { Kind, Nearby } from "../../../src/domain/nearbyPlaces";
import { short } from "../../../src/domain/trip";
import { haptic } from "../../../src/haptics";
import { Check, Compass, Plus, Utensils, X } from "../../../src/icons";
import { toast, toastError } from "../../../src/stores/toast";
import { color, radius, space, type, iconButtonFill } from "../../../src/theme/tokens";

// Places to visit and places to eat for the trip's destination, from its Wikivoyage travel guide. "+" asks which day and puts the place on it (with its map position); tapping a row shows the whole description.
export default function Places() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [spots, setSpots] = useState<string[]>([]);   // the trip's places: the main destination, then any others
  const [spot, setSpot] = useState(0);
  const [kind, setKind] = useState<Kind>("see");
  const destination = spots[spot] ?? "";
  const [days, setDays] = useState<string[]>([]);
  const [picking, setPicking] = useState<Nearby | null>(null);   // the place waiting for its day
  const [open, setOpen] = useState<string | null>(null);   // whose description is shown in full
  const [places, setPlaces] = useState<Nearby[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<Map<string, { item?: string; day: string }>>(new Map());   // place -> the plan it made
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
        setDays(all);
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

  const add = async (p: Nearby, day: string | undefined) => {
    setPicking(null);
    if (adding || added.has(p.id) || !day) return;
    setAdding(p.id);
    const r = await createItem({ tripId: id, title: p.title, type: "place", day, startTime: null, participantIds: [], location: { text: p.title, url: null, place: p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng, name: p.title } : null }, description: p.summary });
    setAdding(null);
    if (!r.ok) return toastError(r.message);
    haptic.success();
    setAdded((a) => new Map(a).set(p.id, { item: r.id, day }));
    const item = r.id;
    toast(`${p.title} was added to ${short(day)}.`, item ? { label: "Undo", onPress: () => void undo(p, item) } : undefined);
  };

  const undo = async (p: Nearby, item: string) => {
    if (adding) return;
    setAdding(p.id);
    const r = await deleteItem(item);
    setAdding(null);
    if (!r.ok) return toastError(r.message);
    setAdded((a) => { const next = new Map(a); next.delete(p.id); return next; });
    toast("Removed from the plan");
  };

  const ask = (p: Nearby) => (days.length > 1 ? setPicking(p) : add(p, days[0]));

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={space.s4} style={s.close}>
            <X size={22} color={color.iconInk} strokeWidth={2} />
          </Pressable>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={s.heading}>Places</Text>
        </View>

        <SegmentedControl accessibilityLabel="What to show" value={kind} onChange={(k) => { setKind(k); setPlaces(null); }}
          options={[{ value: "see", label: "Places to visit" }, { value: "eat", label: "Restaurants" }]} />
        {spots.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.chips}>
            {spots.map((p, i) => <Chip key={p} role="tab" label={p.split(",")[0]} accessibilityLabel={`Places near ${p}`} selected={i === spot} onPress={() => { setSpot(i); setPlaces(null); }} />)}
          </ScrollView>
        )}

        {error && <><Alert variant="negative" persist>{error}</Alert><Button label="Try again" onPress={load} type="secondaryNeutral" size="medium" /></>}
        {!error && places === null && <Skeleton label={kind === "see" ? "Finding places to visit" : "Finding restaurants"} variant="list" />}
        {places?.length === 0 && <Text style={s.help}>{`We couldn't find ${kind === "see" ? "places to visit" : "restaurants"} in the travel guide for ${destination}. You can still add your own from Add > Itinerary item.`}</Text>}
        {places?.map((p) => (
          <View key={p.id} style={s.row}>
            <Pressable accessibilityRole="button" accessibilityLabel={p.title} accessibilityState={{ expanded: open === p.id }} onPress={() => setOpen((o) => (o === p.id ? null : p.id))} style={s.main} dip={false}>
              {p.photo ? <Image accessibilityIgnoresInvertColors source={{ uri: p.photo }} contentFit="cover" style={s.photo} />
                : <View style={[s.photo, s.noPhoto]}>{p.kind === "eat" ? <Utensils size={22} color={color.charcoal} strokeWidth={1.75} /> : <Compass size={22} color={color.charcoal} strokeWidth={1.75} />}</View>}
              <View style={s.text}>
                <Text style={s.title}>{p.title}</Text>
                {p.km !== null && <Text style={s.meta}>{p.km < 1 ? "Under 1 km away" : `${p.km} km away`}</Text>}
                {!!p.summary && <Text numberOfLines={open === p.id ? undefined : 1} style={s.meta}>{p.summary}</Text>}
                {added.has(p.id) && (
                  <View accessible accessibilityLabel={`${p.title} added`} style={s.done}>
                    <Check size={16} color={color.obsidian} strokeWidth={3} />
                    <Text style={s.doneText}>Added to {short(added.get(p.id)!.day)}</Text>
                  </View>
                )}
              </View>
            </Pressable>
            {added.has(p.id)
              ? !!added.get(p.id)!.item && <TextButton label="Undo" onPress={() => undo(p, added.get(p.id)!.item!)} disabled={adding !== null} />
              : <Pressable accessibilityRole="button" accessibilityLabel={`Add ${p.title}`} accessibilityState={{ busy: adding === p.id, disabled: adding !== null }} onPress={() => ask(p)} disabled={!days.length || adding !== null} hitSlop={space.s4} style={[s.add, s.plus]}>
                  <Plus size={22} color={color.obsidian} strokeWidth={2} />
                </Pressable>}
          </View>
        ))}
      </ScrollView>
      <BottomSheet visible={!!picking} onClose={() => setPicking(null)} title="Add to which day?">
        <SheetRows>
          {days.map((d, i) => <ListItem key={d} title={`Day ${i + 1} · ${short(d)}`} trailing="chevron" onPress={() => picking && add(picking, d)} />)}
        </SheetRows>
      </BottomSheet>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  content: { paddingHorizontal: space.s20, paddingTop: space.s20, paddingBottom: space.s32, gap: space.s12 },
  header: { flexDirection: "row", alignItems: "center", gap: space.s12 },
  close: { width: 48, height: 48, borderRadius: radius.pill, borderCurve: "continuous", ...iconButtonFill, alignItems: "center", justifyContent: "center" },
  heading: { ...type.label, fontSize: 18, flex: 1, color: color.obsidian },
  help: { ...type.body, color: color.charcoal },
  bleed: { flexGrow: 0, marginHorizontal: -space.s20 },
  chips: { gap: space.s8, paddingHorizontal: space.s20 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s12 },
  main: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.s12, paddingVertical: space.s8 },
  photo: { width: 64, height: 64, borderRadius: radius.card, borderCurve: "continuous" },
  noPhoto: { backgroundColor: color.softGrey, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: 2 },
  title: { ...type.label, color: color.obsidian },
  meta: { ...type.fieldMessage, color: color.charcoal },
  add: { width: 40, height: 40, borderRadius: radius.pill, borderCurve: "continuous", alignItems: "center", justifyContent: "center" },
  plus: iconButtonFill,
  done: { flexDirection: "row", alignItems: "center", gap: space.s4 },
  doneText: { ...type.fieldMessage, color: color.obsidian },
});
