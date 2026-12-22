import { Alert } from "../src/components/Alert";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Pressable } from "../src/components/Pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { loadMyProfile } from "../src/api/profile";
import { findPlacePhoto } from "../src/api/placePhoto";
import { createTrip, uploadCover, uploadCoverFromUrl } from "../src/api/trips";
import { Image as ImageIcon, X } from "../src/icons";
import { Button } from "../src/components/Buttons";
import { PlaceSearchField } from "../src/components/PlaceSearchField";
import { FieldLabel, FieldMessage, TextField } from "../src/components/TextField";
import { DateRangeField } from "../src/components/DateRangeField";
import { toIso, TripDraft, TripErrors, validateTrip } from "../src/domain/trip";
import { useKeyboardHeight } from "../src/hooks/useKeyboardHeight";
import { color, radius, space, type } from "../src/theme/tokens";

// New trips start in my preferred currency (Profile > Settings), or INR when none is set; it can be changed in Trip settings until money is added.
const MAX_PLACES = 6;   // the main destination and up to five more
const nameOf = (p: { title: string; subtitle: string }) => (p.subtitle ? `${p.title}, ${p.subtitle.split(", ").pop()}` : p.title);

export default function CreateTrip() {
  const { bottom } = useSafeAreaInsets();
  const kb = useKeyboardHeight();
  const router = useRouter();
  const key = useRef(`${Date.now()}-${Math.random().toString(36).slice(2)}`).current;
  const [draft, setDraft] = useState<TripDraft>({ name: "", destination: "", start: "", end: "" });
  const [places, setPlacesRaw] = useState<string[]>([]);   // places picked from the search: the main destination first, then the others
  const [query, setQuery] = useState("");
  const [currency, setCurrency] = useState("INR");
  useEffect(() => { loadMyProfile().then((m) => { if (m?.currency) setCurrency(m.currency); }); }, []);
  const setPlaces = (list: string[]) => { setPlacesRaw(list); setDraft((d) => ({ ...d, destination: list[0] ?? query, more: list.slice(1) })); };
  const [errors, setErrors] = useState<TripErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cover, setCover] = useState<{ uri: string; mime: string } | null>(null);
  // A photo of the main place from Wikipedia, used as the cover unless a photo is chosen. It is only ever a suggestion: the trip is made without it if it fails.
  const [auto, setAuto] = useState<string | null>(null);
  const mainPlace = places[0];
  useEffect(() => {
    setAuto(null);
    if (!mainPlace) return;
    const stop = new AbortController();
    findPlacePhoto(mainPlace, stop.signal).then((u) => { if (!stop.signal.aborted) setAuto(u); });
    return () => stop.abort();
  }, [mainPlace]);
  const pickCover = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1, allowsEditing: true, aspect: [16, 9] });
    if (!res.canceled && res.assets[0]) setCover({ uri: res.assets[0].uri, mime: res.assets[0].mimeType ?? "image/jpeg" });
  };

  const submit = async () => {
    if (busy) return;
    const e = validateTrip(draft, toIso(new Date()));
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) return;
    setBusy(true);
    const r = await createTrip(draft, currency, key);
    // The cover is optional and uploaded once the trip exists (its folder is the trip id). If it fails the trip is still made,
    // and the owner can add a cover from the trip later.
    if (r.ok && cover) await uploadCover(r.tripId, cover.uri, cover.mime);
    else if (r.ok && auto) await uploadCoverFromUrl(r.tripId, auto);
    setBusy(false);
    if (r.ok) router.replace({ pathname: "/trip/[id]", params: { id: r.tripId } });
    else setFormError(r.message);
  };

  return (
    <View style={s.screen}>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={[s.content, { paddingTop: space.s20 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={space.s4} style={s.close}>
          <X size={22} color={color.iconInk} strokeWidth={2} />
        </Pressable>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={s.heading}>Start new trip</Text>

        {cover ? (
          // Once a photo is chosen the wide card gives way to a square thumbnail; tapping it picks a different photo.
          <Pressable accessibilityRole="button" accessibilityLabel="Change image" onPress={pickCover} style={s.thumb}>
            <Image accessibilityIgnoresInvertColors source={{ uri: cover.uri }} style={s.thumbImage} />
          </Pressable>
        ) : auto ? (
          <View style={s.autoRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="Change image" onPress={pickCover} style={s.thumb}>
              <Image accessibilityIgnoresInvertColors source={{ uri: auto }} style={s.thumbImage} />
            </Pressable>
            <Text maxFontSizeMultiplier={1.3} style={s.autoText}>{`A photo of ${mainPlace.split(",")[0]} from Wikipedia. Tap it to choose your own.`}</Text>
          </View>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Add image" onPress={pickCover} style={s.cover}>
            <View style={s.coverIcon}><ImageIcon size={24} color={color.forestInk} strokeWidth={1.75} /></View>
            <Text maxFontSizeMultiplier={1.3} style={s.coverText}>Add Image</Text>
          </Pressable>
        )}

        <TextField label="Trip name" placeholder="Trip name" value={draft.name} autoCapitalize="words" onChangeText={(v) => setDraft({ ...draft, name: v })}
          status={errors.name ? "error" : undefined} message={errors.name} />
        <PlaceSearchField label="Location" placeholder="Search a city or place" value={query} autoCapitalize="words"
          onChangeText={(v) => { setQuery(v); if (places.length === 0) setDraft((d) => ({ ...d, destination: v })); }}
          onPick={(p) => { const n = nameOf(p); if (!places.some((x) => x.toLowerCase() === n.toLowerCase())) setPlaces([...places, n].slice(0, MAX_PLACES)); setQuery(""); }}
          status={errors.destination ? "error" : undefined} message={errors.destination} />
        {places.length > 0 && (
          <View style={s.field}>
            <View style={s.chips}>
              {places.map((m, i) => (
                <Pressable key={m} accessibilityRole="button" accessibilityLabel={`Remove ${m}${i === 0 ? ", main destination" : ""}`} onPress={() => setPlaces(places.filter((x) => x !== m))} style={[s.chip, i === 0 && s.chipMain]}>
                  <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={[s.chipText, i === 0 && s.chipTextMain]}>{m.split(",")[0]}</Text>
                  <X size={16} color={i === 0 ? color.paper : color.iconInk} strokeWidth={2} />
                </Pressable>
              ))}
            </View>
            <FieldMessage>{places.length > 1 ? "The first place is the main destination. Tap a place to remove it. Search to add more." : "Search to add more places. Tap a place to remove it."}</FieldMessage>
          </View>
        )}
        <View style={s.field}>
          <FieldLabel>Duration</FieldLabel>
          <DateRangeField label="Duration" start={draft.start} end={draft.end} invalid={!!(errors.start || errors.end)}
            onChange={(r) => setDraft({ ...draft, start: r.start, end: r.end })} />
          {(errors.start || errors.end) && <FieldMessage status="error">{(errors.start ?? errors.end)!}</FieldMessage>}
        </View>
        {formError && <Alert variant="negative">{formError}</Alert>}
      </ScrollView>
      <View style={[s.footer, { paddingBottom: (kb || bottom) + space.s12 }]}>
        <Button label={busy ? "Creating…" : "Create trip"} onPress={submit} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  content: { paddingHorizontal: space.s20, paddingBottom: space.s24, gap: space.s20 },
  close: { width: 44, height: 44, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.softGrey, alignItems: "center", justifyContent: "center" },
  heading: { ...type.sheetTitle, color: color.brandBlack, marginBottom: space.s4 },
  cover: { minHeight: 154, borderRadius: radius.tile, borderCurve: "continuous", backgroundColor: color.cream, alignItems: "center", justifyContent: "center", gap: space.s12, overflow: "hidden" },
  thumb: { width: 104, height: 104, borderRadius: radius.card, borderCurve: "continuous", overflow: "hidden", backgroundColor: color.neutralWash },
  thumbImage: { width: "100%", height: "100%" },
  coverIcon: { width: 56, height: 56, borderRadius: radius.card, borderCurve: "continuous", borderWidth: 1, borderColor: color.borderNeutral, backgroundColor: color.paper, alignItems: "center", justifyContent: "center" },
  autoRow: { flexDirection: "row", alignItems: "center", gap: space.s16 },
  autoText: { ...type.fieldMessage, color: color.charcoal, flex: 1 },
  coverText: { ...type.label, color: color.obsidian },
  field: { gap: space.s8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s8 },
  chip: { flexDirection: "row", alignItems: "center", gap: space.s8, minHeight: 44, maxWidth: "100%", paddingHorizontal: space.s16, borderRadius: radius.pill, backgroundColor: color.softGrey },
  chipMain: { backgroundColor: color.brandBlack },
  chipTextMain: { color: color.paper },
  chipText: { ...type.buttonSmall, color: color.obsidian, flexShrink: 1 },
  footer: { paddingHorizontal: space.s20, paddingTop: space.s12, borderTopWidth: 1, borderTopColor: color.borderNeutral, backgroundColor: color.paper },
});
