import { useFocusEffect, useGlobalSearchParams, useRouter } from "expo-router";
import { Skeleton } from "../../../../src/components/Skeleton";
import { TripMenu } from "../../../../src/components/TripMenu";
import { ChevronLeft, MoreHorizontal, Pencil, Trash2 } from "../../../../src/icons";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { Image } from "expo-image";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Linking, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Pressable } from "../../../../src/components/Pressable";
import Animated, { Extrapolation, interpolate, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cascadeDayTimes, deleteItem, ItineraryResult, loadItinerary, moveItem, reorderDay, restoreItem } from "../../../../src/api/itinerary";
import { listMembers, Member } from "../../../../src/api/members";
import { loadTripStatus } from "../../../../src/api/trips";
import { toast } from "../../../../src/stores/toast";
import { haptic } from "../../../../src/haptics";
import { scheduleOnRN } from "react-native-worklets";
import { Alert } from "../../../../src/components/Alert";
import { BlurView } from "expo-blur";
import { AvatarGroup } from "../../../../src/components/Avatar";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useReduceTransparency } from "../../../../src/hooks/useReduceTransparency";
import { Badge } from "../../../../src/components/Badge";
import { PrimaryButton, TextButton, glossFill } from "../../../../src/components/Buttons";
import { DateField } from "../../../../src/components/DateField";
import { ReorderList } from "../../../../src/components/ReorderList";
import { SuggestedPlaces } from "../../../../src/components/SuggestedPlaces";
import { PlanThumb } from "../../../../src/components/PlanThumb";
import { DayMap } from "../../../../src/components/DayMap";
import { groupByDay, Item, reorderDay as reorderItems, tripDays } from "../../../../src/domain/itinerary";
import { CARD_COLORS, dayHeading, formatRange, time12 } from "../../../../src/domain/trip";
import { dayRouteUrl, mapsOpenUrl, mapsSearchUrl, parseMapsUrl, Place } from "../../../../src/domain/maps";
import { usePullToRefresh } from "../../../../src/hooks/usePullToRefresh";
import { color, font, radius, space, type, track } from "../../../../src/theme/tokens";

// The pin for an item: its stored coordinates, or, for items saved before the link could be read, whatever the saved link says.
const placeOf = (i: Item): Place | null =>
  i.latitude !== null && i.longitude !== null ? { lat: i.latitude, lng: i.longitude, name: i.formatted_address }
  : parseMapsUrl(i.location_url ?? i.location_text ?? "");

// The line under the title: the place's name; else, when there is no map, the location as typed (a link that never resolved is still shown).
// The place to look a photo up for: its name, not a link that never resolved.
const thumbPlace = (i: Item): string | null => { const l = placeLabel(i); return l && !/^https?:/i.test(l) ? l : null; };
const placeLabel = (i: Item): string | null => {
  const p = placeOf(i);
  return p ? p.name : i.location_text;
};

// Where tapping a plan goes: its pin, else the link it was saved with, else its place text searched in Maps. Null when it has no place at all.
const mapsTarget = (i: Item): string | null => {
  const p = placeOf(i);
  if (p) return mapsOpenUrl(p);
  if (i.location_url) return i.location_url;
  return i.location_text?.trim() ? (/^https?:/i.test(i.location_text.trim()) ? i.location_text.trim() : mapsSearchUrl(i.location_text)) : null;
};

// One day: its heading stays under the navigation row while that day's plans scroll past, then the next day's heading takes over.
function StickyDay({ title, scrollY, pinY, offset, children }: { title: string; scrollY: SharedValue<number>; pinY: number; offset: number; children: React.ReactNode }) {
  const y = useSharedValue(0);      // where the day starts inside the sheet
  const h = useSharedValue(0);      // how tall the day is
  const headH = useSharedValue(52);
  const head = useAnimatedStyle(() => ({ transform: [{ translateY: Math.min(Math.max(scrollY.value + pinY - offset - y.value, 0), Math.max(h.value - headH.value, 0)) }] }));
  return (
    <View onLayout={(e) => { y.value = e.nativeEvent.layout.y; h.value = e.nativeEvent.layout.height; }}>
      <Animated.View onLayout={(e) => { headH.value = e.nativeEvent.layout.height; }} style={[s.dayHead, head]}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.4} style={s.dayTitle}>{title}</Text>
      </Animated.View>
      {children}
    </View>
  );
}

// The trip's first page: back, add guests and settings on top; the trip header; then the plan, with a chip per day that sticks to the
// top as you scroll so the day's items pass beneath it.
export default function Trip() {
  const { id } = useGlobalSearchParams<{ id: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const { width, height: windowH } = useWindowDimensions();
  const router = useRouter();
  const [state, setState] = useState<ItineraryResult | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [cover, setCover] = useState<string | null>(null);
  // The page is told to hold still straight away (not after a re-render), so a pinch or a drag on the map never starts a scroll underneath it.
  const scroller = useRef<ScrollView>(null);
  const holdPage = (hold: boolean) => { scroller.current?.setNativeProps({ scrollEnabled: !hold }); setMapBusy(hold); };
  // While a plan is being dragged the page must not scroll under the finger. No state here: re-rendering the screen mid-drag would rebuild the gesture.
  const lockScroll = (hold: boolean) => scroller.current?.setNativeProps({ scrollEnabled: !hold });
  const [mapBusy, setMapBusy] = useState(false);   // true while a finger is zooming or dragging the day map, so the page does not scroll under it
  const [painting, setPainting] = useState<string | null>(null);   // a painting of the destination, drawn behind the header when the owner has made one
  const [band, setBand] = useState<string | null>(null);   // the card colour picked in the trip's settings, shown behind the header
  const [menu, setMenu] = useState(false);
  const isOwner = members.some((m) => m.isMe && m.role === "owner");
  const myId = members.find((m) => m.isMe)?.id;
  // Only the person who added a plan, or the trip owner, can change it, so only they get the options button (the server enforces it too).
  const canManage = (i: Item) => isOwner || (!!myId && i.created_by_member_id === myId);

  // The header appears once its colour, cover and people have all come back, so it does not pop in piece by piece.
  const [extras, setExtras] = useState({ look: false, people: false });
  const load = useCallback(async () => {
    loadTripStatus(id).then((t) => { if (t.ok) { setDestination(t.destination); setCover(t.coverUrl); setPainting(t.paintingUrl); setBand(CARD_COLORS[t.cardColor] ?? null); } }).finally(() => setExtras((e) => ({ ...e, look: true })));
    listMembers(id).then((r) => { if (r.ok) setMembers(r.members); }).finally(() => setExtras((e) => ({ ...e, people: true })));
    setState(await loadItinerary(id));
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const pull = usePullToRefresh(load);

  // A trip with no plans yet shows the places to visit near its destination; once it has been seen empty the list stays, so several can be added.
  const [destination, setDestination] = useState("");
  const [suggest, setSuggest] = useState(false);
  const [listed, setListed] = useState<boolean | null>(null);   // null while the suggestions load, then whether there are any
  const [moving, setMoving] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);
  const move = async (itemId: string, version: number, day: string) => {
    setMoving(null);
    setMoveError(null);
    const r = await moveItem(itemId, day, version);
    if (!r.ok) setMoveError(r.message);
    await load();
  };
  // Dragging a plan to a new place in its day: the screen shows the new order and times at once, then the server saves them (and the page reloads either way).
  const rearrange = async (day: string, list: Item[], from: number, to: number) => {
    const ids = list.map((i) => i.id);
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    setMoveError(null);
    setState((s) => (s?.ok ? { ...s, items: reorderItems(s.items, ids) } : s));
    haptic.tap();
    const r = await reorderDay(id, day, ids);
    if (!r.ok) { haptic.warn(); setMoveError(r.message); } else await cascadeDayTimes(id, day);   // then the later plans' times follow the new order by distance
    await load();
  };
  // Deleting a plan is instant and can be undone: a plan is only hidden, so the toast offers to bring it straight back (no "are you sure").
  const removePlan = async (item: Item) => {
    setMoving(null);
    setMoveError(null);
    const r = await deleteItem(item.id);
    if (!r.ok) { haptic.warn(); setMoveError(r.message); return; }
    haptic.success();
    toast("Plan deleted", { label: "Undo", onPress: async () => { const u = await restoreItem(item.id); if (!u.ok) setMoveError(u.message); await load(); } });
    await load();
  };
  const edit = (item: Item) => { setMoving(null); router.push({ pathname: "/trip/[id]/add-item", params: { id, itemId: item.id } }); };
  const add = (day?: string) => router.push({ pathname: "/trip/[id]/add-item", params: { id, ...(day && { day }) } });
  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const ok = state?.ok ? state : null;
  useEffect(() => { if (ok && ok.items.length === 0) setSuggest(true); }, [ok]);
  const grouped = useMemo(() => (ok ? groupByDay(ok.items) : []), [ok]);
  const days = useMemo(() => (ok ? tripDays(ok.trip.start_date, ok.trip.end_date, grouped.map((d) => d.date)) : []), [ok, grouped]);
  const dayItems = (d: string): Item[] => grouped.find((g) => g.date === d)?.items ?? [];

  // The navigation row (back, people, options) is pinned over the photo. The photo, name and dates are the first thing in the scroller, so they
  // scroll up under it; then every day's plans follow, one heading per day.
  const navH = top + space.s16 + 48 + space.s12;
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { scrollY.value = e.contentOffset.y; });

  const heroH = navH + 220;   // the photo runs from the top of the screen to here; the sheet below overlaps its bottom edge by 28
  const onPhoto = !!(cover || painting);   // the name and dates are white on a photo, dark on the trip colour
  const ink = onPhoto ? color.paper : color.obsidian;

  // Once the sheet has scrolled up to the navigation row, the row turns white with a divider and its buttons turn light.
  const sheetTop = heroH - radius.sheet;
  const trigger = sheetTop - navH;
  const [stuck, setStuck] = useState(false);   // flips halfway through the fade; only the "+N" colour follows it
  useAnimatedReaction(() => scrollY.value >= trigger - 12, (v, prev) => { if (v !== prev) scheduleOnRN(setStuck, v); });
  const progress = (y: number) => { "worklet"; return interpolate(y, [trigger - 24, trigger], [0, 1], Extrapolation.CLAMP); };
  const navBg = useAnimatedStyle(() => ({ opacity: progress(scrollY.value) }));
  const fadeOut = useAnimatedStyle(() => ({ opacity: 1 - progress(scrollY.value) }));
  const fadeIn = useAnimatedStyle(() => ({ opacity: progress(scrollY.value) }));
  const solid = useReduceTransparency();
  // Over the photo the buttons are frosted glass (a flat dark tint with Reduce Transparency on); as the sheet reaches the row the glass fades out and a light grey fades in.
  const backdrop = (
    <>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.glassFill, fadeOut]}>
        {solid ? null : <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />}
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.roundLight, fadeIn]} />
    </>
  );
  const round = (label: string, onPress: () => void, icon: (c: string) => React.ReactNode) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={space.s4} style={s.round}>
      {backdrop}
      <Animated.View style={[s.iconLayer, fadeOut]}>{icon(color.paper)}</Animated.View>
      <Animated.View style={[s.iconLayer, fadeIn]}>{icon(color.brandBlack)}</Animated.View>
    </Pressable>
  );
  const ic = (c: string) => ({ size: 22, color: c, strokeWidth: 1.75 }) as const;

  return (
    <GestureHandlerRootView style={s.screen}>
    {/* The trip photo stays put behind the page: the plans sheet scrolls up over it. */}
      <View pointerEvents="none" style={[s.hero, { height: heroH }, band ? { backgroundColor: band } : null]}>
        {cover || painting ? <Image source={{ uri: (cover ?? painting) as string }} contentFit="cover" transition={200} accessible={false} style={StyleSheet.absoluteFill} /> : null}
        {/* One dark gradient over the whole photo: darker at the top (status bar, buttons) and at the bottom (name and dates), lighter between. */}
        {onPhoto ? (
          <Svg pointerEvents="none" width="100%" height={heroH} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color.brandBlack} stopOpacity={0.6} />
                <Stop offset="0.4" stopColor={color.brandBlack} stopOpacity={0.3} />
                <Stop offset="1" stopColor={color.brandBlack} stopOpacity={0.55} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#shade)" />
          </Svg>
        ) : null}
        {ok ? (
          <View style={s.info}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[s.tripName, { color: ink }]}>{ok.trip.name}</Text>
            <Text maxFontSizeMultiplier={1.3} style={[s.tripDates, { color: ink }]}>{formatRange(ok.trip.start_date, ok.trip.end_date)}</Text>
          </View>
        ) : null}
      </View>
    <Animated.ScrollView ref={scroller} style={s.scroll} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} refreshControl={pull} scrollEnabled={!mapBusy} scrollEventThrottle={16} showsVerticalScrollIndicator={false} onScroll={onScroll}
      contentContainerStyle={{ paddingBottom: bottom + space.s64 + space.s32 }}>
      <View style={{ height: sheetTop }} />
      <View style={[s.sheet, { minHeight: windowH }]}>
        {state === null || (state.ok && !(extras.look && extras.people)) ? (
          <View style={s.pad}><Skeleton label="Loading itinerary" variant="tripHeader" /></View>
        ) : !ok ? (
          <View style={[s.pad, s.gap]}>
            <Alert variant="negative" persist>{(state as { message: string }).message}</Alert>
            <TextButton label="Retry" onPress={load} />
          </View>
        ) : null}
        {state === null && <View style={s.pad}><Skeleton label="Loading plans" variant="planRows" /></View>}
        {ok && ok.items.length === 0 && (extras.look && destination === "" ? true : listed === false) && (
          <View style={[s.pad, s.gap]}>
            <Text maxFontSizeMultiplier={1.4} style={s.text}>No plans yet. Add the first thing your group will do.</Text>
            <PrimaryButton label="Add a plan" onPress={() => add(ok.trip.start_date)} />
          </View>
        )}
        {suggest && ok && destination !== "" && <SuggestedPlaces tripId={id} destination={destination} day={ok.trip.start_date} dayLabel="Day 1" onAdded={load} onShown={setListed} />}
        {ok && ok.items.length > 0 && (
          <View style={s.days}>
            {moveError && <View style={s.pad}><Alert variant="negative">{moveError}</Alert></View>}
            {days.map((d, n) => {
              const list = dayItems(d);
              const pins = list.flatMap((i) => { const p = placeOf(i); return p ? [p] : []; });
              return (
                <StickyDay key={d} title={`Day ${n + 1} : ${dayHeading(d)}`} scrollY={scrollY} pinY={navH} offset={sheetTop + radius.sheet}>
                  <View style={s.dayBody}>
                  {list.length === 0 ? (
                    <PrimaryButton label="Add a plan" onPress={() => add(d)} />
                  ) : (
                    <>
                      {pins.length >= 2 && <View style={s.dayMap}><DayMap stops={pins} routeUrl={dayRouteUrl(list.map((i) => ({ place: placeOf(i), text: i.location_text })))} onTouching={holdPage} /></View>}
                      <ReorderList gap={space.s8} onHold={lockScroll} onMove={(from, to) => rearrange(d, list, from, to)}
                        rows={list.map((i) => ({ id: i.id, draggable: canManage(i), node: (
                        <View style={s.item}>
                          <View style={s.itemHead}>
                            <Text maxFontSizeMultiplier={1.3} style={s.timeText}>{i.start_time ? time12(i.start_time) : "Any time"}</Text>
                            {canManage(i) && (
                              <Pressable accessibilityRole="button" accessibilityLabel={`Options for ${i.title}`} accessibilityState={{ expanded: moving === i.id }} hitSlop={space.s8}
                                onPress={() => setMoving(moving === i.id ? null : i.id)} style={s.more}>
                                <MoreHorizontal size={22} color={color.iconInk} strokeWidth={2} />
                                </Pressable>
                            )}
                          </View>
                          <Pressable accessibilityRole="button" accessibilityLabel={i.title} accessibilityHint={[mapsTarget(i) ? "Opens in Maps." : "", canManage(i) ? "Press and hold, then drag to rearrange the day." : ""].join(" ").trim() || undefined}
                            accessibilityActions={canManage(i) ? [{ name: "move", label: `Move ${i.title} to another day` }, { name: "edit", label: `Edit ${i.title}` }] : undefined}
                            onAccessibilityAction={(e) => (e.nativeEvent.actionName === "edit" ? edit(i) : setMoving(i.id))}
                            onPress={() => { const u = mapsTarget(i); if (u) Linking.openURL(u).catch(() => toast("Couldn't open Maps")); }}
                            style={s.card}>
                            <View style={[s.head4, moving === i.id && !placeOf(i) && s.head4Open]}>
                              <PlanThumb place={thumbPlace(i)} />
                              <View style={s.cardText}>
                              <View style={s.titleRow}>
                              <Text maxFontSizeMultiplier={1.4} style={[s.itemTitle, s.grow]}>{i.title}</Text>
                              </View>
                            {i.is_outside_trip_range && <Badge variant="warning" label="Outside trip dates" />}
                            {i.description ? <Text maxFontSizeMultiplier={1.4} style={s.note}>{i.description}</Text> : null}
                                                          </View>
                            </View>
                            {moving === i.id && canManage(i) && (
                              <View style={[s.move]}>
                                <DateField compact dark label={`New day for ${i.title}`} value={i.day_date} min={ok.trip.start_date} max={ok.trip.end_date} onChange={(day) => move(i.id, i.version, day)} />
                                <Pressable accessibilityRole="button" accessibilityLabel="Edit plan" onPress={() => edit(i)} hitSlop={space.s4} style={s.edit}>
                                  <Pencil size={22} color={color.paper} strokeWidth={1.75} />
                                </Pressable>
                                <Pressable accessibilityRole="button" accessibilityLabel="Delete plan" onPress={() => removePlan(i)} hitSlop={space.s4} style={s.trash}>
                                  <Trash2 size={22} color={color.paper} strokeWidth={1.75} />
                                </Pressable>
                              </View>
                            )}
                          </Pressable>
                        </View>
                        ) }))} />
                    </>
                  )}
                  </View>
                </StickyDay>
              );
            })}
          </View>
        )}
      </View>
    </Animated.ScrollView>

    {/* The navigation row: pinned over the photo with glass buttons; it turns white with a divider once the sheet reaches it. */}
    <View style={[s.nav, { height: navH, paddingTop: top + space.s16 }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.navWhite, navBg]} />
      {round("Back", back, (c) => <ChevronLeft {...ic(c)} />)}
      <View style={s.grow} />
      {members.length > 0 && (
        <View style={s.people}>
          {backdrop}
          <AvatarGroup people={members.map((m) => ({ name: m.display_name, uri: m.avatarUrl, guest: m.membership_type === "guest" }))} size={40} max={1} onPhoto dark={stuck} onPress={() => router.push({ pathname: "/trip/[id]/guests", params: { id } })} />
        </View>
      )}
      {round("Trip options", () => setMenu(true), (c) => <MoreHorizontal {...ic(c)} />)}
    </View>

    <TripMenu tripId={id} isOwner={isOwner} visible={menu} onClose={() => setMenu(false)} />
    </GestureHandlerRootView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  scroll: { flex: 1 },
  hero: { position: "absolute", top: 0, left: 0, right: 0 },
  navWhite: { backgroundColor: color.paper, borderBottomWidth: 1, borderBottomColor: color.borderNeutral },
  glassFill: { backgroundColor: color.glass },
  iconLayer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  roundLight: { backgroundColor: color.buttonGrey },
  pad: { paddingHorizontal: space.s20, paddingTop: space.s24 },
  dayBody: { gap: space.s16, paddingHorizontal: space.s20 },
  dayHead: { zIndex: 2, paddingHorizontal: space.s20, paddingVertical: space.s12, backgroundColor: color.paper },
  sheet: { borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, borderCurve: "continuous", backgroundColor: color.paper, paddingTop: radius.sheet },
  info: { position: "absolute", left: space.s20, right: space.s20, bottom: radius.sheet + space.s40, alignItems: "center", gap: space.s8 },
  tripName: { ...type.pageTitle, fontSize: 40, lineHeight: 46, letterSpacing: track(40), textAlign: "center" },
  tripDates: { ...type.fieldValue, textAlign: "center" },
  people: { overflow: "hidden", height: 48, padding: space.s4, borderRadius: radius.pill, borderCurve: "continuous", alignItems: "center", justifyContent: "center" },
  nav: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 5, flexDirection: "row", alignItems: "flex-start", gap: space.s8, paddingHorizontal: space.s20 },
  grow: { flex: 1 },
  round: { overflow: "hidden", width: 48, height: 48, borderRadius: radius.pill, borderCurve: "continuous", alignItems: "center", justifyContent: "center" },
  body: { paddingHorizontal: space.s20, paddingTop: space.s8, gap: space.s16 },
  date: { ...type.label, color: color.charcoal },
  days: { gap: space.s16 },
  list: { gap: space.s8 },
  dayTitle: { ...type.label, fontSize: 22, lineHeight: 28, letterSpacing: track(22), color: color.obsidian },
  item: { borderRadius: radius.tile, borderCurve: "continuous", backgroundColor: color.softGrey, padding: space.s4 },   // the grey card holds the time and the white card
  itemHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingRight: space.s8 },
  timeText: { ...type.fieldMessage, color: color.obsidian, fontVariant: ["tabular-nums"], paddingHorizontal: space.s12, paddingVertical: space.s8 },
  card: { overflow: "hidden", borderRadius: radius.card + space.s4, borderCurve: "continuous", backgroundColor: color.paper },
  head4: { flexDirection: "row", gap: space.s12, padding: space.s16 },
  cardText: { flex: 1, gap: space.s4 },
  head4Open: { paddingBottom: 0 },   // the panel below brings its own 8pt
  move: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: space.s8, paddingTop: space.s8, paddingHorizontal: space.s8, paddingBottom: space.s16 },   // pushed to the right, 8pt from the card's edges
  more: { width: 32, height: 32, borderRadius: radius.pill, borderCurve: "continuous", alignItems: "center", justifyContent: "center" },
  edit: { width: 40, height: 40, borderRadius: radius.pill, borderCurve: "continuous", ...glossFill, alignItems: "center", justifyContent: "center" },
  trash: { width: 40, height: 40, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.alarmRed, alignItems: "center", justifyContent: "center" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.s8 },
  itemTitle: { ...type.label, flex: 1, fontSize: 17, letterSpacing: track(17), color: color.obsidian },
  note: { ...type.fieldMessage, color: color.charcoal },
  dayMap: { marginBottom: space.s8 },
  gap: { gap: space.s8 },
  text: { ...type.fieldValue, color: color.charcoal },
});
