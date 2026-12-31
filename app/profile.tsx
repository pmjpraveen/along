import { useFocusEffect, useRouter } from "expo-router";
import { PinnedBack, useContentTop, useScrollY } from "../src/components/PinnedBack";
import Animated from "react-native-reanimated";
import { Skeleton } from "../src/components/Skeleton";
import { Camera, Coins, ImagePlus, Pencil, FileText, Globe, LogOut, Shield, Trash2 } from "../src/icons";

const GOLD = passportArt.gold;   // the gold used for embossing on a passport cover
import * as ImagePicker from "expo-image-picker";
import { useCallback, useDeferredValue, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Pressable } from "../src/components/Pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { loadStamps, StampsResult } from "../src/api/passport";
import { Currency, deleteMyAccount, listCurrencies, loadMyProfile, removeAvatar, setMyCountry, setMyCurrency, signOut, uploadAvatar } from "../src/api/profile";
import { Alert } from "../src/components/Alert";
import { SearchField } from "../src/components/SearchField";
import { Avatar } from "../src/components/Avatar";
import { BottomSheet, SheetRows } from "../src/components/BottomSheet";
import { Dialog } from "../src/components/Dialog";
import { ListItem } from "../src/components/ListItem";
import { toast } from "../src/stores/toast";
import { useProfile } from "../src/stores/profile";
import { appVersionLabel } from "../src/appVersion";
import { matches } from "../src/domain/search";
import { Flag } from "../src/components/Flag";
import { COUNTRIES, countryName, currencyOf, PASSPORTS } from "../src/domain/countries";
import { TextButton } from "../src/components/Buttons";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { LeatherTexture } from "../src/components/LeatherTexture";
import { PassportShine } from "../src/components/PassportShine";
import { compactDate } from "../src/domain/trip";
import { usePullToRefresh } from "../src/hooks/usePullToRefresh";
import { color, font, radius, space, type, passportArt, track, tint, shadow } from "../src/theme/tokens";

// Me: a big avatar, my details, and my Travel Passport (a count of trips and one stamp per completed trip, most recent first).
// Tap a stamp to reopen that trip's summary.
// A machine-readable line runs the whole width of the page: the text, then filler `<` far past any screen's edge, which the page clips.
const mrzLine = (text: string) => text.padEnd(MRZ_LENGTH, "<");
const MRZ_LENGTH = 200;

export default function Profile() {
  const { top, bottom } = useSafeAreaInsets();
  const { scrollY, onScroll } = useScrollY();
  const contentTop = useContentTop();
  const router = useRouter();
  const [state, setState] = useState<StampsResult | null>(null);
  const me = useProfile((s) => s.me);
  const setMe = useProfile((s) => s.set);
  const load = useCallback(async () => { setState(await loadStamps()); }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => { loadMyProfile().then((p) => { if (p) setMe(p); }); listCurrencies().then(setCurrencies); }, [setMe]);
  const pull = usePullToRefresh(load);
  const stamps = state?.ok ? state.stamps : [];
  const [sheet, setSheet] = useState<"country" | "currency" | "photo" | null>(null);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const open = (s: "country" | "currency" | "photo") => { setQuery(""); setSheet(s); };
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pickCountry = async (code: string) => {
    setSheet(null);
    setError(null);
    const r = await setMyCountry(code);
    if (!r.ok) return setError(r.message);
    setMe((m) => (m ? { ...m, country: code } : m));
    // My country also sets my preferred currency, when the app supports its currency; it can still be changed after.
    const cur = currencyOf(code);
    if (!cur || cur === me?.currency) return;
    const c = await setMyCurrency(cur);
    if (c.ok) setMe((m) => (m ? { ...m, currency: cur } : m)); else setError(c.message);
    if (!currencies.length) listCurrencies().then(setCurrencies);
  };
  const changePhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (res.canceled || !res.assets[0]) return;
    setError(null);
    const a = res.assets[0];
    const r = await uploadAvatar(a.uri, a.mimeType ?? "image/jpeg");
    if (!r.ok) return setError(r.message);
    loadMyProfile().then((p) => { if (p) setMe(p); });
  };
  const openCurrency = () => { open("currency"); if (!currencies.length) listCurrencies().then(setCurrencies); };
  const pickCurrency = async (code: string) => {
    setSheet(null);
    setError(null);
    const r = await setMyCurrency(code);
    if (r.ok) setMe((m) => (m ? { ...m, currency: code } : m)); else setError(r.message);
  };
  // With a picture set, tapping it asks what to do (a new one, or remove it); without one it goes straight to choosing.
  const pickAfterClose = useRef(false);
  const takeOut = async () => {
    setSheet(null);
    setError(null);
    const r = await removeAvatar();
    if (!r.ok) return setError(r.message);
    setMe((m) => (m ? { ...m, avatarUrl: null } : m));
    toast("Profile picture removed");
  };
  const logOut = async () => { setError(null); const r = await signOut(); if (!r.ok) setError(r.message); };
  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const r = await deleteMyAccount();
    setBusy(false);
    setConfirmDelete(false);
    if (!r.ok) setError(r.message);
  };
  const icon = (I: typeof Globe, danger?: boolean) => <View style={[s.icon, danger && s.iconDanger]}><I size={24} color={danger ? color.alarmRed : color.obsidian} strokeWidth={1.5} /></View>;
  // The cover takes its colour from the passport of my country (teal until one is chosen).
  const passport = me?.country ? PASSPORTS[me.country] : undefined;
  const cover = passport?.cover ?? passportArt.defaultCover;
  const [coverSize, setCoverSize] = useState<{ w: number; h: number } | null>(null);
  const mrzName = (me?.name ?? "").toUpperCase().replace(/[^A-Z]/g, "");

  return (
    <View style={s.screen}>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} style={s.scroll} refreshControl={pull} contentContainerStyle={[s.content, { paddingTop: contentTop, paddingBottom: bottom + space.s24 }]}>

        <Text maxFontSizeMultiplier={1.2} style={s.heading}>Profile</Text>

        {/* Who I am on the left, what I have done on the right. */}
        <View style={s.hero}>
          <View style={s.who}>
            <Pressable accessibilityRole="button" accessibilityLabel="Change profile picture" onPress={() => (me?.avatarUrl ? open("photo") : changePhoto())} hitSlop={space.s8}>
              <Avatar name={me?.name ?? ""} uri={me?.avatarUrl} size={96} />
              <View style={s.camera}>{me?.avatarUrl ? <Pencil size={18} color={color.iconInk} strokeWidth={2} /> : <Camera size={18} color={color.iconInk} strokeWidth={2} />}</View>
            </Pressable>
            {me ? (
              <>
                <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} numberOfLines={2} style={s.name}>{me.name}</Text>
                <Text maxFontSizeMultiplier={1.3} numberOfLines={1} ellipsizeMode="middle" style={s.email}>{me.email}</Text>
              </>
            ) : <Skeleton label="Loading your name" variant="profileName" />}
          </View>
          <View style={s.stats}>
            {[
              { label: "Trips", value: state?.ok ? String(stamps.length) : "–" },
              { label: "Places", value: state?.ok ? String(new Set(stamps.map((x) => x.destination_name)).size) : "–" },
              { label: "Member since", value: me?.since.slice(0, 4) ?? "–" },
            ].map((x, i) => (
              <View key={x.label} accessible accessibilityLabel={`${x.label}: ${x.value}`} style={[s.stat, i > 0 && s.statLine]}>
                <Text maxFontSizeMultiplier={1.3} style={s.statValue}>{x.value}</Text>
                <Text maxFontSizeMultiplier={1.3} style={s.statLabel}>{x.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <Pressable accessibilityRole="button" accessibilityLabel="Passport" accessibilityHint="Opens your passport" disabled={!state?.ok} dip={false}
          onPress={() => router.push("/passport")} style={[s.card, s.passportCard]} onLayout={(e) => setCoverSize({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) })}>
          {/* The whole card is the passport cover: colour of my country's passport, a faint grain, and a gold embossed frame and title. */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {/* the same pebbled leather as the passport book's cover, with a light-to-dark wash so the card still reads as a lit cover */}
            {coverSize && <LeatherTexture w={coverSize.w} h={coverSize.h} base={cover} cell={3.4} />}
            <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#fff" stopOpacity={0.12} />
                  <Stop offset="0.5" stopColor="#000" stopOpacity={0} />
                  <Stop offset="1" stopColor="#000" stopOpacity={0.3} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#wash)" />
            </Svg>
            {/* The shine: a glint that sweeps across the cover, rests, and repeats. */}
            <PassportShine />
            <View style={s.frame} />
          </View>
          <View style={[s.passportTitleRow]}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.passportTitle}>Passport</Text>
            <Globe size={22} color={GOLD} strokeWidth={1.5} />
          </View>
          {state === null ? (
            <Skeleton label="Loading your passport" variant="cover" />
          ) : !state.ok ? (
            <View style={s.gap}>
              <Alert variant="negative" persist>{state.message}</Alert>
              <TextButton label="Retry" onPress={load} />
            </View>
          ) : (
            <>
            <View style={s.cover}>
              <View style={s.inset}>
              {/* The passport's page: two machine-readable lines; it runs off the bottom like a page in a cover. */}
              <View style={s.page}>
                <Text numberOfLines={1} ellipsizeMode="clip" maxFontSizeMultiplier={1.2} style={s.mrz}>{mrzLine(`<<${passport?.iso3 ?? "ALONG"}<<${mrzName}<<MEMBERSINCE${compactDate(me?.since ?? "")}<<`)}</Text>
                <Text numberOfLines={1} ellipsizeMode="clip" maxFontSizeMultiplier={1.2} style={s.mrz}>{mrzLine(`TRIPS${String(stamps.length).padStart(3, "0")}`)}</Text>
              </View>
              </View>
            </View>
            </>
          )}
        </Pressable>

        {error && <Alert variant="negative">{error}</Alert>}

        <View style={s.prefs}>
          {[
            { title: "Country", value: countryName(me?.country ?? null), art: me?.country ? <Flag code={me.country} width={40} /> : <Globe size={28} color={color.obsidian} strokeWidth={1.5} />, onPress: () => open("country") },
            { title: "Preferred currency", value: me?.currency ? `${currencies.find((c) => c.code === me.currency)?.name ?? me.currency} · ${me.currency}` : "Not set. New trips use INR", art: <Coins size={28} color={color.obsidian} strokeWidth={1.5} />, onPress: openCurrency },
          ].map((c) => (
            <Pressable key={c.title} accessibilityRole="button" accessibilityLabel={`${c.title}, ${c.value}`} onPress={c.onPress} style={s.pref}>
              <View style={s.prefArt}>{c.art}</View>
              <Text maxFontSizeMultiplier={1.3} style={s.prefTitle}>{c.title}</Text>
              <Text maxFontSizeMultiplier={1.3} style={s.prefValue}>{c.value}</Text>
            </Pressable>
          ))}
        </View>

        <View style={s.list}>
          <ListItem title="Privacy policy" leading={icon(Shield)} trailing="chevron" onPress={() => router.push("/privacy")} />
          <ListItem title="Terms of use" leading={icon(FileText)} trailing="chevron" onPress={() => router.push("/terms")} />
          <ListItem title="Log out" leading={icon(LogOut)} trailing="chevron" onPress={logOut} />
          <ListItem title="Delete account" subtitle="Shared expenses stay on trips" leading={icon(Trash2, true)} destructive trailing="chevron" onPress={() => setConfirmDelete(true)} />
        </View>
        <Text accessibilityLabel={appVersionLabel()} maxFontSizeMultiplier={1.3} style={s.version}>{appVersionLabel()}</Text>
      </Animated.ScrollView>
      <PinnedBack title="Profile" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} scrollY={scrollY} />
      <BottomSheet visible={sheet === "photo"} onClose={() => setSheet(null)} title="Profile picture"
        onClosed={() => { if (pickAfterClose.current) { pickAfterClose.current = false; changePhoto(); } }}>
        <SheetRows>
          <ListItem title="Choose a new photo" leading={icon(ImagePlus)} trailing="chevron" onPress={() => { pickAfterClose.current = true; setSheet(null); }} />
          <ListItem title="Remove photo" leading={icon(Trash2, true)} destructive trailing="chevron" onPress={takeOut} />
        </SheetRows>
      </BottomSheet>
      <BottomSheet visible={sheet === "country"} onClose={() => setSheet(null)} title="Country" tall header={<SearchField placeholder="Search countries" value={query} onChangeText={setQuery} />}>
        <SheetRows>
          {COUNTRIES.filter((c) => matches(deferred, c.name)).map((c) => (
            <ListItem key={c.code} title={c.name} leading={<View style={s.flag}><Flag code={c.code} width={32} /></View>} trailing="radio" checked={c.code === me?.country} onPress={() => pickCountry(c.code)} />
          ))}
        </SheetRows>
      </BottomSheet>
      <BottomSheet visible={sheet === "currency"} onClose={() => setSheet(null)} title="Preferred currency" tall header={<SearchField placeholder="Search currencies" value={query} onChangeText={setQuery} />} body="New trips start with this currency. Trips you already have keep theirs.">
        {currencies.length === 0 ? <Skeleton label="Loading currencies" variant="switchRows" /> : (
        <SheetRows>
          {currencies.filter((c) => matches(deferred, c.name, c.code)).map((c) => (
            <ListItem key={c.code} title={c.name} subtitle={c.code} trailing="radio" checked={c.code === me?.currency} onPress={() => pickCurrency(c.code)} />
          ))}
        </SheetRows>
        )}
      </BottomSheet>
      <Dialog visible={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete your account?" subheader="This can't be undone"
        body="Your name will show as Deleted user, and you'll be signed out for good. Expenses and payments you shared stay on the trip so everyone else's balances remain correct."
        actionLabel={busy ? "Deleting…" : "Delete account"} actionType="destructive" onAction={remove} actionBusy={busy} secondaryLabel="Keep my account" onSecondary={() => setConfirmDelete(false)} />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  scroll: { flex: 1 },
  content: { paddingHorizontal: space.s20, gap: space.s16 },
  prefs: { flexDirection: "row", gap: space.s12, zIndex: 1 },   // above the rows, whose white would cut the shadow off
  pref: { flex: 1, padding: space.s16, gap: space.s4, borderRadius: radius.sheet, borderCurve: "continuous", backgroundColor: color.paper, ...shadow.floating },
  prefArt: { minHeight: 40, justifyContent: "center", marginBottom: space.s8 },
  prefTitle: { ...type.label, color: color.obsidian },
  prefValue: { ...type.fieldMessage, color: color.charcoal },
  heading: { ...type.pageTitle, color: color.obsidian },
  hero: { flexDirection: "row", alignItems: "center", gap: space.s16, padding: space.s20, borderRadius: radius.sheet, borderCurve: "continuous", backgroundColor: color.paper, ...shadow.floating },
  who: { flex: 3, alignItems: "center", gap: space.s8 },
  name: { ...type.sheetTitle, fontSize: 24, lineHeight: 30, letterSpacing: track(24), color: color.obsidian, textAlign: "center" },
  email: { ...type.fieldMessage, color: color.charcoal },
  stats: { flex: 2 },
  stat: { paddingVertical: space.s12 },
  statLine: { borderTopWidth: 1, borderTopColor: color.outline },
  statValue: { ...type.sheetTitle, fontSize: 22, lineHeight: 28, color: color.obsidian, fontVariant: ["tabular-nums"] },
  statLabel: { ...type.fieldMessage, color: color.obsidian },
  camera: { position: "absolute", right: -2, bottom: -2, width: 28, height: 28, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.paper, borderWidth: 1, borderColor: color.borderNeutral, alignItems: "center", justifyContent: "center" },
  card: { padding: space.s20, gap: space.s12, borderRadius: radius.sheet, borderCurve: "continuous", backgroundColor: color.softGrey },
  cover: { height: 80, borderRadius: radius.card, borderCurve: "continuous", overflow: "hidden" },
  inset: { flex: 1, paddingHorizontal: space.s12, paddingTop: space.s8 },
  page: { flex: 1, paddingHorizontal: space.s16, paddingTop: space.s16, borderTopLeftRadius: radius.tile, borderTopRightRadius: radius.tile, borderCurve: "continuous", backgroundColor: color.paper, gap: 2 },
  mrz: { fontFamily: font.medium, fontSize: 11, lineHeight: 16, letterSpacing: 0, color: color.charcoal },
  // The passport card is inset 8 on the left, right and bottom, so its cover sits close to the edge; the title keeps the usual text margin.
  passportCard: { paddingTop: space.s20, paddingHorizontal: space.s8, paddingBottom: space.s8, backgroundColor: "transparent", overflow: "hidden" },
  passportTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.s12 },
  passportTitle: { ...type.fieldValue, fontFamily: font.semibold, letterSpacing: 2, textTransform: "uppercase", color: GOLD },
  frame: { position: "absolute", top: 6, left: 6, right: 6, bottom: 6, borderRadius: radius.tile, borderCurve: "continuous", borderWidth: 1, borderColor: passportArt.goldFrame },
  gap: { gap: space.s8 },
  list: { marginHorizontal: -space.s16 },   // rows pad themselves, so their icons line up with the cards
  icon: { width: 40, height: 24, borderRadius: radius.pill, borderCurve: "continuous", alignItems: "center", justifyContent: "center" },
  iconDanger: { height: 40, backgroundColor: tint.danger },
  flag: { width: 40, alignItems: "center" },
  body: { ...type.fieldValue, color: color.charcoal },
  version: { ...type.fieldMessage, color: color.charcoal, textAlign: "center", marginTop: space.s8 },
});
