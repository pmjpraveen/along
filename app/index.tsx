import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { Skeleton } from "../src/components/Skeleton";
import { Bell, History } from "../src/icons";
import { useCallback, useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Pressable } from "../src/components/Pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { unreadCount } from "../src/api/notifications";
import { loadMyProfile } from "../src/api/profile";
import { useProfile } from "../src/stores/profile";
import { listTrips, TripCard, TripListResult } from "../src/api/trips";
import { Alert } from "../src/components/Alert";
import { ProgressiveBlur } from "../src/components/ProgressiveBlur";
import { UpdateSheet } from "../src/components/UpdateSheet";
import { useAppUpdate } from "../src/hooks/useAppUpdate";
import { Avatar, AvatarGroup } from "../src/components/Avatar";
import { BlurView } from "expo-blur";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useReduceTransparency } from "../src/hooks/useReduceTransparency";
import { Button, TextButton } from "../src/components/Buttons";
import { TripCover } from "../src/components/TripCover";
import { formatRange, nextUpFirst, toIso, tripCountdown } from "../src/domain/trip";
import { usePullToRefresh } from "../src/hooks/usePullToRefresh";
import { useMyNotificationsRealtime } from "../src/hooks/useTripRealtime";
import { useSession } from "../src/stores/session";
import { color, font, radius, space, type, track } from "../src/theme/tokens";

const PHASE: Record<TripCard["phase"], string> = { draft: "Draft", upcoming: "Upcoming", active: "Ongoing", completed: "Completed", archived: "Archived" };
const NO_TRIPS = require("../assets/illustrations/first-trip.webp");
const GAP = space.s12;
const HERO_RATIO = 0.78;   // the next trip's photo is taller than wide

// A small frosted chip over a photo (a flat dark tint with Reduce Transparency on).
function GlassChip({ text, style }: { text: string; style: object }) {
  const solid = useReduceTransparency();
  return (
    <View style={[s.chip, style]}>
      {solid ? null : <BlurView pointerEvents="none" intensity={40} tint="dark" style={StyleSheet.absoluteFill} />}
      <Text maxFontSizeMultiplier={1.3} style={s.chipText}>{text}</Text>
    </View>
  );
}

function BlurFill() {
  const solid = useReduceTransparency();
  return solid ? null : <BlurView pointerEvents="none" intensity={40} tint="dark" style={StyleSheet.absoluteFill} />;
}

// Home: a greeting with notifications and profile on top, then the trips I'm planning (history sits beside the title), and the one primary
// action pinned at the bottom. Sign-in leaves invite links waiting; this sends me back to them.
// The button's glint plays once each time the app opens, not on every return to Home.
let shineShown = false;

export default function Home() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const pending = useSession((s) => s.pendingInvite);
  const [trips, setTrips] = useState<TripListResult | null>(null);
  const me = useProfile((s) => s.me);
  const setMe = useProfile((s) => s.set);
  const name = me?.name ?? null;
  const [shine] = useState(() => { const first = !shineShown; shineShown = true; return first ? 2 : 0; });
  const [unread, setUnread] = useState(0);
  const refresh = useCallback(() => {
    listTrips().then(setTrips);
    unreadCount().then(setUnread);
  }, []);
  useFocusEffect(refresh);
  useFocusEffect(useCallback(() => { loadMyProfile().then((p) => { if (p) setMe(p); }); }, [setMe]));
  useMyNotificationsRealtime(() => { unreadCount().then(setUnread); });
  const pull = usePullToRefresh(() => Promise.all([listTrips().then(setTrips), unreadCount().then(setUnread)]));
  // First time in: the name and country are asked before anything else (a person who has a country has done this).
  if (me && !me.country) return <Redirect href="/onboarding" />;
  if (pending) return <Redirect href={{ pathname: "/join/[token]", params: { token: pending } }} />;

  const firstName = name?.trim().split(/\s+/)[0];
  const planning = trips?.ok ? nextUpFirst(trips.trips.filter((t) => t.phase !== "completed" && t.phase !== "archived")) : [];
  // Nothing left to plan: either no trips at all, or every trip is finished.
  const empty = trips?.ok === true && planning.length === 0;
  const update = useAppUpdate();
  const hasFinished = trips?.ok === true && trips.trips.length > 0;
  const today = toIso(new Date());
  const [next, ...others] = planning;
  const tile = (width - space.s20 * 2 - GAP) / 2;   // one column of the two

  return (
    <View style={s.screen}>
      <ScrollView style={s.scroll} refreshControl={pull} contentContainerStyle={[s.content, empty && s.contentEmpty, { paddingTop: top + space.s8, paddingBottom: empty ? bottom + space.s16 : bottom + space.s64 + space.s48 }]}>
        <View style={s.top}>
          <View style={s.greeting}>
            <Text maxFontSizeMultiplier={1.3} style={s.hi}>Hi,</Text>
            {me ? <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.name}>{firstName || "traveller"}</Text> : <Skeleton label="Loading your name" variant="greetingName" />}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"} onPress={() => router.push("/notifications")} style={s.round}>
            <Bell size={22} color={color.brandBlack} strokeWidth={1.75} />
            {unread > 0 && <View style={s.dot} />}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Profile and travel passport" onPress={() => router.push("/profile")} hitSlop={space.s4}>
            <Avatar name={name ?? ""} uri={me?.avatarUrl} size={48} />
          </Pressable>
        </View>

        {update && <UpdateSheet storeUrl={update.storeUrl} />}

        {!empty && (        <View style={s.sectionRow}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.section}>Next up</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Trip history" onPress={() => router.push("/history")} style={s.roundSmall} hitSlop={space.s8}>
            <History size={22} color={color.brandBlack} strokeWidth={1.75} />
          </Pressable>
        </View>
        )}

        {trips === null ? (
          <Skeleton label="Loading your trips" variant="tiles" />
        ) : !trips.ok ? (
          <View style={s.gap}>
            <Alert variant="negative" persist>{trips.message}</Alert>
            <TextButton label="Retry" onPress={refresh} />
          </View>
        ) : empty ? (
          <View style={s.empty}>
            <View style={s.emptyCenter}>
              <Image accessible accessibilityRole="image" accessibilityLabel="A suitcase packed with travel essentials" accessibilityIgnoresInvertColors source={NO_TRIPS} style={s.emptyImage} resizeMode="contain" />
              <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.emptyTitle}>{hasFinished ? "No trips planned" : "Plan your first trip"}</Text>
              <Text maxFontSizeMultiplier={1.4} style={s.emptyBody}>{hasFinished ? "All your trips are wrapped up. Start a new one, or look back at the old ones." : "Plan new trip now with your friends"}</Text>
            </View>
            <View style={s.emptyAction}>
              <Button label="Start new trip" shine={shine} onPress={() => router.push("/create-trip")} />
              {hasFinished && <Button label="See completed trips" type="secondary" onPress={() => router.push("/history")} />}
            </View>
          </View>
        ) : (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel={`${next.name}, ${next.destination_name}, ${formatRange(next.start_date, next.end_date)}, ${tripCountdown(next.start_date, next.end_date, next.phase, today)}`} style={s.hero}
              onPress={() => router.push({ pathname: "/trip/[id]", params: { id: next.id } })}>
              <TripCover uri={next.coverUrl} destination={next.destination_name} ratio={HERO_RATIO} corner={radius.xLarge} />
              <Svg pointerEvents="none" style={s.heroShade} width="100%" height="45%" preserveAspectRatio="none">
                <Defs><LinearGradient id="heroShade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#000" stopOpacity="0" /><Stop offset="1" stopColor="#000" stopOpacity="0.6" /></LinearGradient></Defs>
                <Rect width="100%" height="100%" fill="url(#heroShade)" />
              </Svg>
              <GlassChip text={tripCountdown(next.start_date, next.end_date, next.phase, today)} style={s.chipTop} />
              {next.members.length > 0 && (
                <View style={s.faces}>
                  <BlurFill />
                  <AvatarGroup people={next.members} size={32} max={1} onPhoto />
                </View>
              )}
              <View style={s.heroText}>
                <Text maxFontSizeMultiplier={1.3} style={s.heroName}>{next.name}</Text>
                <Text maxFontSizeMultiplier={1.3} style={s.heroDates}>{formatRange(next.start_date, next.end_date)}</Text>
              </View>
            </Pressable>
            {others.length > 0 && (
              <>
                <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[s.section, s.planning]}>Planning</Text>
                <View style={s.grid}>
                  {others.map((t) => (
                    <Pressable key={t.id} accessibilityRole="button" accessibilityLabel={`${t.name}, ${t.destination_name}, ${formatRange(t.start_date, t.end_date)}, ${tripCountdown(t.start_date, t.end_date, t.phase, today)}`} style={{ width: tile, gap: space.s8 }}
                      onPress={() => router.push({ pathname: "/trip/[id]", params: { id: t.id } })}>
                      <View>
                        <TripCover uri={t.coverUrl} destination={t.destination_name} ratio={1} corner={radius.tile} />
                        <GlassChip text={tripCountdown(t.start_date, t.end_date, t.phase, today)} style={s.chipTile} />
                      </View>
                      <View style={s.meta}>
                        <Text numberOfLines={2} maxFontSizeMultiplier={1.3} style={s.tileName}>{t.name}</Text>
                        <Text maxFontSizeMultiplier={1.3} style={s.tileDates}>{formatRange(t.start_date, t.end_date)}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </>
        )}

      </ScrollView>
      {!empty && trips?.ok && (
      <>
      {/* The one primary action stays in reach however many trips there are. */}
      {/* The bar floats over the list; a blur that thins out toward the top lets it melt into the page. It starts just above the button, so it stays clear of the cards above. */}
      <View pointerEvents="box-none" style={[s.footer, { paddingBottom: bottom + space.s12 }]}>
        <ProgressiveBlur edge="bottom" />
        <Button label="Start new trip" shine={shine} onPress={() => router.push("/create-trip")} />
      </View>
      </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  scroll: { flex: 1 },
  content: { paddingHorizontal: space.s20, gap: space.s12 },
  top: { flexDirection: "row", alignItems: "center", gap: space.s8, marginBottom: space.s8 },
  greeting: { flex: 1 },
  hi: { ...type.fieldMessage, color: color.obsidian },
  name: { ...type.sheetTitle, fontSize: 20, lineHeight: 26, letterSpacing: track(20), color: color.obsidian },
  round: { width: 48, height: 48, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.buttonGrey, alignItems: "center", justifyContent: "center" },
  roundSmall: { width: 40, height: 40, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.buttonGrey, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 11, right: 15, width: 9, height: 9, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.alarmRed },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.s8 },
  section: { ...type.fieldMessage, color: color.charcoal },
  hero: { borderRadius: radius.xLarge, borderCurve: "continuous", overflow: "hidden" },
  heroShade: { position: "absolute", left: 0, right: 0, bottom: 0 },
  heroText: { position: "absolute", left: space.s24, right: space.s24, bottom: space.s24, gap: space.s4 },
  heroName: { ...type.sheetTitle, fontSize: 20, lineHeight: 26, letterSpacing: track(20), color: color.paper },
  heroDates: { ...type.fieldValue, color: color.paper },
  planning: { marginTop: space.s16 },
  grid: { flexDirection: "row", flexWrap: "wrap", columnGap: GAP, rowGap: space.s24 },
  chip: { position: "absolute", overflow: "hidden", borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.glass, paddingHorizontal: space.s16, height: 40, justifyContent: "center" },
  chipTop: { top: space.s16, left: space.s16 },
  faces: { position: "absolute", top: space.s16, right: space.s16, height: 40, padding: space.s4, overflow: "hidden", borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.glass, alignItems: "center", justifyContent: "center" },
  chipTile: { top: space.s8, left: space.s8, paddingHorizontal: space.s12, height: 32 },
  chipText: { fontFamily: font.semibold, fontSize: 14, lineHeight: 20, letterSpacing: track(14), color: color.paper },
  meta: { gap: space.s4 },
  tileName: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22, letterSpacing: track(16), color: color.obsidian },
  tileDates: { fontFamily: font.medium, fontSize: 13, lineHeight: 18, letterSpacing: track(13), color: color.slate },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: space.s20, paddingTop: space.s24 },
  blurStep: { position: "absolute", left: 0, right: 0, bottom: 0 },
  gap: { gap: space.s8 },
  contentEmpty: { flexGrow: 1 },
  empty: { flex: 1 },
  emptyCenter: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.s8 },
  emptyImage: { width: 250, height: 286, marginBottom: space.s16 },
  emptyTitle: { ...type.sheetTitle, fontSize: 24, lineHeight: 30, letterSpacing: track(24), textAlign: "center", color: color.obsidian },
  emptyBody: { ...type.fieldValue, textAlign: "center", color: color.slate },
  emptyAction: { alignSelf: "stretch", marginTop: space.s16, gap: space.s12 },
});
