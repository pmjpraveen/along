import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Skeleton } from "../../../src/components/Skeleton";
import { ChevronRight } from "../../../src/icons";
import Animated from "react-native-reanimated";
import { PinnedBack, useContentTop, useScrollY } from "../../../src/components/PinnedBack";
import { useCallback, useDeferredValue, useEffect, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Pressable } from "../../../src/components/Pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { TripCover } from "../../../src/components/TripCover";
import { findTripPhoto, TripPhoto } from "../../../src/api/tripPhoto";
import { loadTripSettings, setTripCardColor, setTripCurrency, SettingsResult, updateTripDates, updateTripDetails, uploadCover, uploadCoverFromUrl } from "../../../src/api/trips";
import { SearchField } from "../../../src/components/SearchField";
import { Alert } from "../../../src/components/Alert";
import { Button, TextButton } from "../../../src/components/Buttons";
import { RangeCalendar } from "../../../src/components/Calendar";
import { matches } from "../../../src/domain/search";
import { Range } from "../../../src/domain/calendar";
import { BottomSheet, SheetRows } from "../../../src/components/BottomSheet";
import { haptic } from "../../../src/haptics";
import { toast } from "../../../src/stores/toast";
import { ListItem } from "../../../src/components/ListItem";
import { PlacesField } from "../../../src/components/PlacesField";
import { FieldLabel, TextField } from "../../../src/components/TextField";
import { CARD_COLORS, formatDate, formatRange, toIso } from "../../../src/domain/trip";
import { color, radius, space, type } from "../../../src/theme/tokens";
import { useKeyboardHeight } from "../../../src/hooks/useKeyboardHeight";

type Draft = { name: string; destination: string; more: string[]; cardColor: number; start: string; end: string; currency: string };

// Trip details, for the trip's owner, as one plain list of fields: the name, the card colour, the dates, the currency (until money is
// involved) and where the trip is going. Text and colour are edited in place and saved together with the one Save button, which only
// lights up when something changed. Dates and currency act at once. (Ending and deleting a trip are not on this page for now.)
export default function TripSettings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { bottom } = useSafeAreaInsets();
  const kb = useKeyboardHeight();   // above the keyboard there is no home indicator to clear
  const { scrollY, onScroll } = useScrollY();
  const contentTop = useContentTop();
  const router = useRouter();
  const [state, setState] = useState<SettingsResult | null>(null);
  const [form, setForm] = useState<Draft | null>(null);
  const [picker, setPicker] = useState(false);
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const [datesOpen, setDatesOpen] = useState(false);
  const [range, setRange] = useState<Range>({ start: "", end: "" });
  const [error, setError] = useState<string | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await loadTripSettings(id);
    setState(r);
    if (r.ok) setForm({ name: r.settings.name, destination: r.settings.destination, more: r.settings.moreDestinations, cardColor: r.settings.cardColor, start: r.settings.start, end: r.settings.end, currency: r.settings.currency });
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const today = toIso(new Date());
  const x = state?.ok ? state.settings : null;
  const over = x ? x.status === "completed" || x.status === "archived" : false;
  const owner = !!x?.isOwner;
  const editable = owner && !over;
  const textDirty = !!x && !!form && (form.name !== x.name || form.destination !== x.destination || form.more.join("|") !== x.moreDestinations.join("|"));
  const colorDirty = !!x && !!form && form.cardColor !== x.cardColor;
  const datesDirty = !!x && !!form && (form.start !== x.start || form.end !== x.end);
  const currencyDirty = !!x && !!form && form.currency !== x.currency;
  // A trip with no photo gets one of its main place (Unsplash, else Wikipedia), saved with the other changes. A photo already there is never replaced.
  const [auto, setAuto] = useState<TripPhoto | null>(null);
  const mainPlace = form?.destination.trim() ?? "";
  const needsPhoto = !!x && editable && !x.coverUrl;
  useEffect(() => {
    setAuto(null);
    if (!needsPhoto || !mainPlace) return;
    const stop = new AbortController();
    const wait = setTimeout(() => findTripPhoto(mainPlace, stop.signal).then((p) => { if (!stop.signal.aborted) setAuto(p); }), 600);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [needsPhoto, mainPlace]);
  const autoDirty = needsPhoto && !!auto;
  const dirty = textDirty || colorDirty || datesDirty || currencyDirty || autoDirty;

  const save = async () => {
    if (!x || !form || saving || !dirty) return;
    setError(null);
    setCheckError(null);
    setNameError(null);
    if (textDirty && !form.name.trim()) { setNameError("Give the trip a name."); return; }
    if (textDirty && !form.destination.trim()) { setCheckError("A trip needs a location."); return; }
    setSaving(true);
    // The text goes first: it checks the version that was read, and picking a colour changes the version.
    const text = textDirty ? await updateTripDetails(id, x.version, { name: form.name, destination: form.destination, description: x.description, more: form.more }) : { ok: true as const };
    const colour = text.ok && colorDirty ? await setTripCardColor(id, form.cardColor) : { ok: true as const };
    const when = text.ok && colour.ok && datesDirty ? await updateTripDates(id, form.start, form.end) : { ok: true as const };
    const money = text.ok && colour.ok && when.ok && currencyDirty ? await setTripCurrency(id, form.currency) : { ok: true as const };
    setSaving(false);
    // The photo is only a suggestion: if it can't be saved the other changes still stand.
    if (text.ok && autoDirty && auto) await uploadCoverFromUrl(id, auto.url, auto.download);
    const failed = [text, colour, when, money].find((r) => !r.ok);
    if (failed && !failed.ok) { haptic.warn(); setError(failed.message); if (text.ok) await load(); return; }
    haptic.success();
    toast("Trip updated");
    await load();
  };
  // The trip photo changes at once, like dates and currency: pick a square crop, upload it, and the trip shows it everywhere.
  const changePhoto = async () => {
    if (photoBusy) return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (res.canceled || !res.assets[0]) return;
    setError(null);
    setPhotoBusy(true);
    const a = res.assets[0];
    const r = await uploadCover(id, a.uri, a.mimeType ?? "image/jpeg");
    setPhotoBusy(false);
    if (!r.ok) { haptic.warn(); return setError(r.message); }
    haptic.success();
    toast("Trip photo updated");
    await load();
  };
  // Dates and currency are chosen in a sheet and kept in the draft with everything else; Save changes sends them.
  const dates = () => {
    setDatesOpen(false);
    if (form) setForm({ ...form, start: range.start, end: range.end });
  };
  const currency = (code: string) => {
    setPicker(false);
    if (form) setForm({ ...form, currency: code });
  };
  const currencyName = x?.currencies.find((c) => c.code === form?.currency)?.name;
  const canPickCurrency = editable && !x?.hasMoney;

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="never" contentContainerStyle={[s.content, { paddingTop: contentTop, paddingBottom: space.s32 }]}>
        <View style={s.head}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.15} style={s.heading}>Trip details</Text>
          {!!x && <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={s.subtitle}>{x.name}</Text>}
        </View>

        {state === null ? (
          <Skeleton label="Loading settings" variant="fields" />
        ) : !x || !form ? (
          <View style={s.gap}>
            <Alert variant="negative" persist>{(state as { message: string }).message}</Alert>
            <TextButton label="Retry" onPress={load} />
          </View>
        ) : (
          <>
            {!owner && <Alert variant="neutral">Only the trip owner can change these.</Alert>}
            {over && <Alert variant="neutral">This trip has ended, so its name and location are locked.</Alert>}
            {checkError && <Alert variant="negative" inline onClose={() => setCheckError(null)}>{checkError}</Alert>}
            {error && <Alert variant="negative" onClose={() => setError(null)}>{error}</Alert>}

            <View style={s.photoRow}>
              <View style={s.photo}><TripCover uri={x.coverUrl ?? auto?.url ?? null} destination={x.name} ratio={1} /></View>
              <View style={s.photoText}>
                <FieldLabel>Trip photo</FieldLabel>
                {autoDirty && auto && <Text accessibilityRole={auto.link ? "link" : "text"} onPress={auto.link ? () => Linking.openURL(auto.link!) : undefined} maxFontSizeMultiplier={1.4} style={s.hint}>{`A photo of ${mainPlace.split(",")[0]} ${auto.credit}, saved with your changes.`}</Text>}
                {owner && <Button label={photoBusy ? "Uploading…" : x.coverUrl ? "Change photo" : "Choose photo"} type="secondary" size="small" onPress={changePhoto} />}
              </View>
            </View>
            <TextField label="Trip name" placeholder="Trip name" value={form.name} onChangeText={(v) => { setForm({ ...form, name: v }); setNameError(null); }}
              disabled={!editable} autoCapitalize="words" maxLength={80} status={nameError ? "error" : undefined} message={nameError ?? undefined} />
            <View style={s.colourRow}>
              <Text maxFontSizeMultiplier={1.3} style={s.colourLabel}>Card colour</Text>
              <View accessibilityRole="radiogroup" accessibilityLabel="Card colour" style={s.swatches}>
                {CARD_COLORS.map((c, i) => {
                  const on = form.cardColor === i;
                  return (
                    <Pressable key={c} accessibilityRole="radio" accessibilityLabel={`Colour ${i + 1}`} accessibilityState={{ selected: on, disabled: !owner }} disabled={!owner}
                      hitSlop={space.s4} onPress={() => { if (!on) { haptic.select(); setForm({ ...form, cardColor: i }); } }}
                      style={[s.swatch, { backgroundColor: c }, on && s.swatchOn]} />
                  );
                })}
              </View>
            </View>

            <View style={s.field}>
              <FieldLabel disabled={!editable}>Trip dates</FieldLabel>
              <Pressable accessibilityRole="button" accessibilityLabel={`Trip dates, ${formatDate(form?.start ?? x.start)} to ${formatDate(form?.end ?? x.end)}`} disabled={!editable}
                onPress={() => { setRange({ start: form?.start ?? x.start, end: form?.end ?? x.end }); setDatesOpen(true); }} style={[s.pick, !editable && s.pickOff]}>
                <Text maxFontSizeMultiplier={1.4} style={[s.pickValue, s.pickFlex]}>{formatRange(form?.start ?? x.start, form?.end ?? x.end)}</Text>
                {editable && <ChevronRight size={22} color={color.brandBlack} strokeWidth={1.75} />}
              </Pressable>
            </View>

            <View style={s.field}>
              <FieldLabel disabled={!canPickCurrency}>Trip currency</FieldLabel>
              <Pressable accessibilityRole="button" accessibilityLabel={`Trip currency, ${form?.currency ?? x.currency}${x.hasMoney ? ", locked once expenses are added" : ""}`} disabled={!canPickCurrency}
                onPress={() => { setQuery(""); setPicker(true); }} style={[s.pick, !canPickCurrency && s.pickOff]}>
                <Text maxFontSizeMultiplier={1.4} style={[s.pickValue, s.pickFlex]}>{currencyName ? `${form?.currency ?? x.currency} · ${currencyName}` : (form?.currency ?? x.currency)}</Text>
                {canPickCurrency && <ChevronRight size={22} color={color.brandBlack} strokeWidth={1.75} />}
              </Pressable>
              {x.hasMoney && <Text maxFontSizeMultiplier={1.4} style={s.hint}>Locked once expenses are added, so amounts always stay in one currency.</Text>}
            </View>

            {editable ? (
              <PlacesField places={[form.destination, ...form.more].filter((v) => v.trim())} onChange={(list, typed) => setForm((f) => (f ? { ...f, destination: list[0] ?? typed, more: list.slice(1) } : f))} />
            ) : (
              <TextField label="Location" value={form.destination} onChangeText={() => {}} disabled />
            )}


            <BottomSheet visible={datesOpen} onClose={() => setDatesOpen(false)} title="Modify dates" actionLabel="Confirm" actionType="secondaryNeutral" actionDisabled={!range.end} onAction={dates}>
              <RangeCalendar value={range} onChange={setRange} min={x && x.start >= today ? today : undefined} today={today} />
            </BottomSheet>
            <BottomSheet visible={picker} onClose={() => setPicker(false)} title="Currency" tall header={<SearchField placeholder="Search currencies" value={query} onChangeText={setQuery} />} body="Amounts aren't converted, so choose this before adding any expenses.">
              <SheetRows>
                {x.currencies.filter((c) => matches(deferred, c.name, c.code)).map((c) => (
                  <ListItem key={c.code} title={c.name} subtitle={c.code} trailing="radio" checked={c.code === (form?.currency ?? x.currency)} onPress={() => currency(c.code)} />
                ))}
              </SheetRows>
            </BottomSheet>
          </>
        )}
      </Animated.ScrollView>
      <PinnedBack title="Trip details" onPress={back} scrollY={scrollY} />
      {!!x && owner && (
        <View style={[s.footer, { paddingBottom: (kb ? 0 : bottom) + space.s12 }]}>
          <Button label={saving ? "Saving…" : "Save changes"} onPress={save} type={dirty ? "primary" : "secondaryNeutral"} disabled={!dirty && !saving} busy={saving} />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  content: { paddingHorizontal: space.s20, gap: space.s20 },
  head: { gap: space.s4, marginBottom: space.s8 },
  heading: { ...type.pageTitle, color: color.brandBlack },
  subtitle: { ...type.fieldValue, color: color.slate },
  gap: { gap: space.s8 },
  photoRow: { flexDirection: "row", alignItems: "center", gap: space.s16 },
  photo: { width: 88 },
  photoText: { flex: 1, alignItems: "flex-start", gap: space.s8 },
  colourRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s12, minHeight: 44 },
  colourLabel: { ...type.fieldLabel, color: color.obsidian },   // the same label as the fields above it
  swatches: { flexDirection: "row", gap: space.s8 },
  swatch: { width: 34, height: 34, borderRadius: radius.pill, borderCurve: "continuous", borderWidth: 2, borderColor: "transparent" },
  swatchOn: { borderColor: color.brandBlack },
  field: { gap: space.s8 },
  pick: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: space.s8, paddingHorizontal: space.s16, paddingVertical: 12, borderRadius: radius.card, borderCurve: "continuous", borderWidth: 1, borderColor: color.inputBorder, backgroundColor: color.paper },
  pickOff: { borderColor: color.borderNeutral },
  pickValue: { ...type.fieldValue, color: color.obsidian },
  pickFlex: { flex: 1 },
  hint: { ...type.fieldMessage, color: color.slate },
  footer: { paddingHorizontal: space.s20, paddingTop: space.s12, borderTopWidth: 1, borderTopColor: color.borderNeutral, backgroundColor: color.paper },
});
