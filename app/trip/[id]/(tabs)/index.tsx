import { useFocusEffect, useGlobalSearchParams, useRouter } from "expo-router";
import { Skeleton } from "../../../../src/components/Skeleton";
import { TripMenu } from "../../../../src/components/TripMenu";
import { ChevronLeft, MoreHorizontal, Pencil, Trash2 } from "../../../../src/icons";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { Image } from "expo-image";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Linking, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Pressable } from "../../../../src/components/Pressable";
import Animated, { useAnimatedScrollHandler, useSharedValue, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cascadeDayTimes, deleteItem, ItineraryResult, loadItinerary, moveItem, reorderDay, restoreItem } from "../../../../src/api/itinerary";
import { listMembers, Member } from "../../../../src/api/members";
import { loadTripStatus } from "../../../../src/api/trips";
import { toast, toastError } from "../../../../src/stores/toast";
import { haptic } from "../../../../src/haptics";
import { scheduleOnRN } from "react-native-worklets";
import { Alert } from "../../../../src/components/Alert";
import { BlurView } from "expo-blur";
import { AvatarGroup } from "../../../../src/components/Avatar";
import { useReduceTransparency } from "../../../../src/hooks/useReduceTransparency";
import { Badge } from "../../../../src/components/Badge";
import { PrimaryButton, TextButton, glossFill } from "../../../../src/components/Buttons";
import { DateField } from "../../../../src/components/DateField";
import { ReorderList } from "../../../../src/components/ReorderList";
import { PlanThumb } from "../../../../src/components/PlanThumb";
import { TripMap } from "../../../../src/components/TripMap";
import { groupByDay, Item, reorderDay as reorderItems, tripDays } from "../../../../src/domain/itinerary";
import { CARD_COLORS, dayHeading, formatRange, time12 } from "../../../../src/domain/trip";
import { mapsOpenUrl, mapsSearchUrl, parseMapsUrl, Place, stopInView } from "../../../../src/domain/maps";
import { usePullToRefresh } from "../../../../src/hooks/usePullToRefresh";
import { color, radius, shadow, space, type, track } from "../../../../src/theme/tokens";

// The pin for an item: its stored coordinates, or, for items saved before the link could be read, whatever the saved link says.
const LINE = 120;   // how far below the map a card's top passes before the map points at it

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

// The trip's first page: back, add guests and settings on top; the trip header; then the plan, with a chip per day that sticks to the
// top as you scroll so the day's items pass beneath it.
export default function Trip() {
  const { id } = useGlobalSearchParams<{ id: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const router = useRouter();
  const [state, setState] = useState<ItineraryResult | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [cover, setCover] = useState<string | null>(null);
  // The page is told to hold still straight away (not after a re-render), so a pinch or a drag on the map never starts a scroll underneath it.
  const scroller = useRef<ScrollView>(null);
  // While a plan is being dragged the page must not scroll under the finger. No state here: re-rendering the screen mid-drag would rebuild the gesture.
  const lockScroll = (hold: boolean) => scroller.current?.setNativeProps({ scrollEnabled: !hold });
  const [band, setBand] = useState<string | null>(null);   // the card colour picked in the trip's settings, shown behind the header
  const [menu, setMenu] = useState(false);
  const isOwner = members.some((m) => m.isMe && m.role === "owner");
  const myId = members.find((m) => m.isMe)?.id;
  // Only the person who added a plan, or the trip owner, can change it, so only they get the options button (the server enforces it too).
  const canManage = (i: Item) => isOwner || (!!myId && i.created_by_member_id === myId);

  const [destination, setDestination] = useState("");   // the map at the top of the page is of it

  // The header appears once its colour, cover and people have all come back, so it does not pop in piece by piece.
  const [extras, setExtras] = useState({ look: false, people: false });
  const load = useCallback(async () => {
    loadTripStatus(id).then((t) => { if (t.ok) { setDestination(t.destination); setCover(t.coverUrl); setBand(CARD_COLORS[t.cardColor] ?? null); } }).finally(() => setExtras((e) => ({ ...e, look: true })));
    listMembers(id).then((r) => { if (r.ok) setMembers(r.members); }).finally(() => setExtras((e) => ({ ...e, people: true })));
    setState(await loadItinerary(id));
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const pull = usePullToRefresh(load);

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
  const grouped = useMemo(() => (ok ? groupByDay(ok.items) : []), [ok]);
  const days = useMemo(() => (ok ? tripDays(ok.trip.start_date, ok.trip.end_date, grouped.map((d) => d.date)) : []), [ok, grouped]);
  const dayItems = (d: string): Item[] => grouped.find((g) => g.date === d)?.items ?? [];

  // The navigation row (back, people, options) is pinned over the map. The sheet with the name and dates scrolls up over the map; then every day's plans follow, one heading per day.
  const navH = top + space.s16 + 48 + space.s12;
  const mapDays = useMemo(() => days.map((d) => {
    const list = grouped.find((g) => g.date === d)?.items ?? [];
    const pinned = list.flatMap((i) => { const p = placeOf(i); return p ? [{ i, p }] : []; });
    return { stops: pinned.map((x) => x.p), ids: pinned.map((x) => x.i.id), titles: pinned.map((x) => x.i.title) };
  }), [days, grouped]);

  const heroH = navH + 220;   // the map stays put from the top of the screen to here; the plans sheet below overlaps its bottom edge by 28
  const [titleH, setTitleH] = useState(0);   // the name and dates sit above the days, so the day headings stick that much later

  // The map follows the list: at the top it shows every day, then it points at the plan being read.
  const cards = useRef(new Map<string, View>());
  const [focusId, setFocusId] = useState<string | null>(null);
  const look = (y: number, end: number) => {
    const seen: { id: string; y: number }[] = [];
    const pinned = [...cards.current];
    const pick = () => setFocusId(stopInView(seen, heroH + LINE, y <= 8, y >= end - 8));
    if (y <= 8 || !pinned.length) return pick();
    let left = pinned.length;
    for (const [cardId, card] of pinned) card.measureInWindow((_x, top) => { seen.push({ id: cardId, y: top }); if (--left === 0) pick(); });
  };
  // The day being read keeps its heading at the top. It is a fixed line above the list that only changes its words, so it never moves.
  const dayTops = useRef<number[]>([]);   // gathered here, then handed to the UI thread whole: a shared value read back on this thread can be stale
  const tops = useSharedValue<number[]>([]);   // where each day starts inside `days`
  const reading = useSharedValue(-1);
  const [pinned, setPinned] = useState(-1);
  const looked = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    const y = e.contentOffset.y;
    let at = -1;
    for (let n = 0; n < tops.value.length; n++) if (y > 0 && y >= titleH + tops.value[n]) at = n;
    if (at !== reading.value) { reading.value = at; scheduleOnRN(setPinned, at); }
    if (Math.abs(y - looked.value) < 24 && y > 8) return;   // a card is much taller than this, so nothing is missed
    looked.value = y;
    scheduleOnRN(look, y, e.contentSize.height - e.layoutMeasurement.height);
  });
  const focus = useMemo(() => {
    for (let day = 0; day < days.length; day++) {
      const at = mapDays[day].stops.findIndex((_, k) => mapDays[day].ids[k] === focusId);
      if (at >= 0) return { day, stop: mapDays[day].stops[at], title: mapDays[day].titles[at] };
    }
    return null;
  }, [focusId, days, mapDays]);

  // The navigation row (back, people, options) is pinned over the map in frosted glass (a flat dark tint with Reduce Transparency on).
  const solid = useReduceTransparency();
  const backdrop = (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.glassFill]}>
      {solid ? null : <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />}
    </View>
  );
  const round = (label: string, onPress: () => void, icon: (c: string) => React.ReactNode) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={space.s4} style={s.round}>
      {backdrop}
      {icon(color.paper)}
    </Pressable>
  );
  const ic = (c: string) => ({ size: 22, color: c, strokeWidth: 1.75 }) as const;

  return (
    <GestureHandlerRootView style={s.screen}>
      <View style={[s.hero, { height: heroH }, band ? { backgroundColor: band } : null]}>
        <TripMap place={destination} days={mapDays} focus={focus} height={heroH} top={navH}
          fallback={cover ? <Image source={{ uri: cover }} contentFit="cover" transition={200} accessible={false} style={StyleSheet.absoluteFill} /> : null} />
      </View>
      <View style={s.sheet}>
      <Animated.ScrollView ref={scroller} style={s.scroll} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} refreshControl={pull} scrollEventThrottle={16} showsVerticalScrollIndicator={false} onScroll={onScroll}
        contentContainerStyle={{ paddingBottom: bottom + space.s64 + space.s32 }}>
        {ok && (
          <View style={s.info} onLayout={(e) => setTitleH(e.nativeEvent.layout.height)}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.tripName}>{ok.trip.name}</Text>
            <Text maxFontSizeMultiplier={1.3} style={s.tripDates}>{formatRange(ok.trip.start_date, ok.trip.end_date)}</Text>
          </View>
        )}
        {state === null || (state.ok && !(extras.look && extras.people)) ? (
          <View style={s.pad}><Skeleton label="Loading itinerary" variant="tripHeader" /></View>
        ) : !ok ? (
          <View style={[s.pad, s.gap]}>
            <Alert variant="negative" persist>{(state as { message: string }).message}</Alert>
            <TextButton label="Retry" onPress={load} />
          </View>
        ) : null}
        {state === null && <View style={s.pad}><Skeleton label="Loading plans" variant="planRows" /></View>}
        {ok && ok.items.length === 0 && (
          <View style={[s.pad, s.gap]}>
            <Text maxFontSizeMultiplier={1.4} style={s.text}>No plans yet. Add the first thing your group will do.</Text>
            <PrimaryButton label="Add a plan" onPress={() => add(ok.trip.start_date)} />
          </View>
        )}
        {ok && ok.items.length > 0 && (
          <View style={s.days}>
            {moveError && <Alert variant="negative" onClose={() => setMoveError(null)}>{moveError}</Alert>}
            {days.map((d, n) => {
              const list = dayItems(d);
              return (
                <View key={d} onLayout={(e) => { dayTops.current[n] = e.nativeEvent.layout.y; tops.value = dayTops.current.slice(0, days.length); }}>
                  <View style={s.dayHead}>
                    <Text accessibilityRole="header" maxFontSizeMultiplier={1.4} style={s.dayTitle}>{`Day ${n + 1} : ${dayHeading(d)}`}</Text>
                  </View>
                  <View style={s.dayBody}>
                  {list.length === 0 ? (
                    <PrimaryButton label="Add a plan" onPress={() => add(d)} />
                  ) : (
                    <>
                      <ReorderList gap={space.s8} onHold={lockScroll} onMove={(from, to) => rearrange(d, list, from, to)}
                        rows={list.map((i) => ({ id: i.id, draggable: canManage(i), node: (
                        <View style={s.item} ref={(v) => { if (v && placeOf(i)) cards.current.set(i.id, v); else cards.current.delete(i.id); }}>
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
                            onPress={() => { const u = mapsTarget(i); if (u) Linking.openURL(u).catch(() => toastError("Couldn't open Maps")); }}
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
                </View>
              );
            })}
          </View>
        )}
      </Animated.ScrollView>
      {ok && days[pinned] !== undefined && (
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.dayHead, s.pinned]}>
          <Text maxFontSizeMultiplier={1.4} style={s.dayTitle}>{`Day ${pinned + 1} : ${dayHeading(days[pinned])}`}</Text>
        </View>
      )}
      </View>

    {/* The navigation row, pinned over the map. */}
    <View style={[s.nav, { height: navH, paddingTop: top + space.s16 }]}>
      {round("Back", back, (c) => <ChevronLeft {...ic(c)} />)}
      <View style={s.grow} />
      {members.length > 0 && (
        <View style={s.people}>
          {backdrop}
          <AvatarGroup people={members.map((m) => ({ name: m.display_name, uri: m.avatarUrl, guest: m.membership_type === "guest" }))} size={40} max={1} onPhoto onPress={() => router.push({ pathname: "/trip/[id]/guests", params: { id } })} />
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
  hero: { overflow: "hidden" },
  glassFill: { backgroundColor: color.glass },
  pad: { paddingHorizontal: space.s20, paddingTop: space.s24 },
  dayBody: { gap: space.s16, paddingHorizontal: space.s20 },
  pinned: { position: "absolute", top: radius.sheet, left: 0, right: 0 },
  dayHead: { paddingHorizontal: space.s20, paddingVertical: space.s12, backgroundColor: color.paper },
  sheet: { ...shadow.sheetOverMap, flex: 1, marginTop: -radius.sheet, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, borderCurve: "continuous", backgroundColor: color.paper, paddingTop: radius.sheet },
  info: { alignItems: "center", gap: space.s4, paddingHorizontal: space.s20, paddingBottom: space.s16 },
  tripName: { ...type.pageTitle, textAlign: "center", color: color.obsidian },
  tripDates: { ...type.fieldValue, textAlign: "center", color: color.slate },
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
  gap: { gap: space.s8 },
  text: { ...type.fieldValue, color: color.charcoal },
});
