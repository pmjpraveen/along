import { ReactNode } from "react";
import { useEffect, useState } from "react";
import { StyleSheet, useWindowDimensions, View, ViewStyle } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing } from "react-native-reanimated";
import { CARD_RATIO } from "./RecapCard";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { motion } from "../theme/motion";
import { color, radius, shimmer, space } from "../theme/tokens";

// What each screen shows while its data loads: grey shapes laid out like the real content (same sizes, same order, same spacing), so the page
// does not jump when the data lands. A soft diagonal band of light sweeps across the shapes (transform only, on the UI thread) so it reads as loading; it is
// white, so it shows on the grey shapes and not on the white page. With Reduce Motion on there is no band. The label tells screen readers what is loading.
export type SkeletonVariant =
  | "switchRows" | "guestRows"                     // plain rows with a switch, the Guests page's switch and people
  | "tiles" | "cards" | "stamps" | "inviteCard"    // Home's two-column grid, History's wide cards, the travel passport (a closed book), the join preview
  | "tripHeader" | "tripTitle" | "planRows"        // the completed trip's header (cover, date, name), the trip page's name and dates, its days of plans
  | "balances" | "balanceCards" | "expenses" | "expenseDetail" | "summaryBody" | "summaryCards"
  | "expenseForm" | "payment" | "recap" | "settings" | "activity" | "placeRows"
  | "dayChips" | "greetingName" | "profileName" | "profileCard"                 // the profile page's name, and its email and member-since card
  | "memories" | "cover" | "block";

const BAND = 140;   // the width of the band of light

const Bar = ({ w, h = 16, style }: { w: ViewStyle["width"]; h?: number; style?: ViewStyle }) => <View style={[s.fill, { width: w, height: h, borderRadius: radius.pill }, style]} />;
const Box = ({ h, r = radius.card, style, children }: { h?: number; r?: number; style?: ViewStyle; children?: ReactNode }) => <View style={[s.fill, { height: h, borderRadius: r }, style]}>{children}</View>;
const Dot = ({ size = 40, style }: { size?: number; style?: ViewStyle }) => <View style={[s.fill, { width: size, height: size, borderRadius: radius.pill }, style]} />;
// Shapes that sit on a grey card are white, like the real content on its card.
const on: ViewStyle = { backgroundColor: color.paper };
const Row = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => <View style={[s.row, style]}>{children}</View>;

// The Balances view: "Who owes whom" as plain rows, then one outlined card a person under "Everyone's totals".
const Balances = () => (
  <>
    <Bar w="38%" />
    <View style={s.outlined}>{[0, 1, 2].map((i) => <Row key={i} style={s.debtRow}><Dot /><Bar w="40%" /><View style={s.spacer} /><Bar w={72} /></Row>)}</View>
    <Bar w="38%" style={s.section} />
    {[0, 1, 2].map((i) => <View key={i} style={s.outlined}><Row style={s.personHead}><Dot /><Bar w="30%" /><View style={s.spacer} /><View style={s.amounts}><Bar w={48} h={12} /><Bar w={72} /></View></Row></View>)}
  </>
);
// Two number tiles and the settle-up line, as on the end trip and completed trip pages.
const SummaryDetails = () => (
  <>
    <Row style={s.tilePair}><Box h={90} r={radius.card} style={s.grow} /><Box h={90} r={radius.card} style={s.grow} /></Row>
    <Box h={56} r={radius.card} />
  </>
);
// A card of label and value rows with hairlines between, as on the expense form and the payment sheet.
const RowsCard = ({ count, dots }: { count: number; dots?: boolean }) => (
  <View style={s.rowsCard}>{Array.from({ length: count }, (_, i) => (
    <View key={i}>
      {i > 0 && <View style={s.hair} />}
      <Row style={{ ...s.formRow, ...s.rowBetween }}><Bar w="22%" h={14} /><Row><Bar w={72} />{dots && <Dot size={32} />}</Row></Row>
    </View>
  ))}</View>
);

export function Skeleton({ label, variant = "block" }: { label: string; variant?: SkeletonVariant }) {
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const sweep = useSharedValue(0);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (reduced) return;
    sweep.value = 0;
    sweep.value = withRepeat(withTiming(1, { duration: motion.skeleton.sweepMs, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(sweep);
  }, [reduced, sweep]);
  const reach = (size.w + size.h) / 2 + BAND;   // far enough that the slanted band starts and ends fully outside the shapes
  const glide = useAnimatedStyle(() => ({ transform: [{ translateX: (sweep.value * 2 - 1) * reach }, { rotate: "45deg" }] }));
  const tile = (width - space.s20 * 2 - space.s12) / 2;   // Home's two columns
  const n = (count: number) => Array.from({ length: count }, (_, i) => i);

  const body = (() => {
    switch (variant) {
      case "switchRows":   // title with a switch: notification choices
        return n(5).map((i) => <Row key={i} style={s.rowBetween}><Bar w="45%" /><Box h={31} r={radius.pill} style={{ width: 51 }} /></Row>);
      case "guestRows":   // the Joined | Yet to join switch, then people
        return <><Box h={52} r={radius.pill} style={s.switchTrack}><Box h={44} r={radius.pill} style={s.switchPill} /></Box>
          <View>{n(4).map((i) => <Row key={i} style={s.listRow}><Dot /><View style={s.lines}><Bar w="40%" /><Bar w="25%" h={12} /></View></Row>)}</View></>;
      case "tiles":   // Home: the next trip as one big card, then two smaller trips
        return <View style={s.tiles}>
          <Box h={tile * 2 + space.s32} r={radius.xLarge} style={{ width: "100%" }} />
          {n(2).map((i) => (<View key={i} style={{ width: tile, gap: space.s8 }}><Box h={tile} r={radius.tile} /><Bar w="70%" h={18} /><Bar w="45%" h={14} /></View>))}
        </View>;
      case "cards": {   // Completed trips: two cards across, each with its photo peeking over the top
        const w = (width - space.s20 * 2 - space.s24) / 2;
        return <View style={s.grid}>{n(4).map((i) => (<View key={i} style={{ width: w }}><Box h={20} style={s.peek} />
          <Box h={160} r={radius.xLarge} style={s.cardFoot}><Bar w="65%" h={20} style={{ ...on, borderRadius: 6 }} /><Bar w="85%" h={30} style={{ ...on, borderRadius: 8 }} /><Bar w="55%" h={12} style={on} /></Box></View>))}</View>;
      }
      case "stamps": {   // the Travel passport page: one closed book, 1 : 1.4, as large as the space under the heading allows
        const w = Math.floor(Math.min(width - space.s20 * 2 - 24, (height - 250) / 1.4));
        return <View style={s.center}><Box h={Math.round(w * 1.4)} r={radius.card} style={{ width: w }} /></View>;
      }
      case "inviteCard":   // the join preview card
        return <Box h={190} r={radius.sheet} style={s.cardCenter}><Bar w={96} h={20} style={{ ...on, borderRadius: 6 }} /><Bar w="70%" h={34} style={{ ...on, borderRadius: 8 }} /><Bar w="45%" h={16} style={on} /><Bar w="35%" h={14} style={on} /></Box>;
      case "tripHeader":   // the trip header: cover, date, name, place, avatars
        return <View style={s.center}><Box h={104} r={radius.tile} style={{ width: 104 }} /><Bar w={96} h={20} style={{ borderRadius: 6 }} /><Bar w="65%" h={32} style={{ borderRadius: 8 }} /><Bar w="40%" h={16} /><Row style={s.avatars}><Dot size={48} /><Dot size={48} /><Dot size={48} /></Row></View>;
      case "tripTitle":   // the trip page's name and dates, centred
        return <View style={s.center}><Bar w="60%" h={32} style={{ borderRadius: 8 }} /><Bar w="35%" h={16} /></View>;
      case "planRows":   // a day's heading, then each plan: a grey card with the time over a white card with picture and text
        return <><Bar w="70%" h={22} />{n(2).map((i) => (
          <Box key={i} r={radius.tile} style={s.planCard}><View style={s.planTime}><Bar w={64} h={14} style={on} /></View>
            <Row style={s.planInner}><Box h={80} r={radius.card} style={{ width: 80 }} /><View style={s.lines}><Bar w="80%" /><Bar w="100%" h={12} /><Bar w="60%" h={12} /></View></Row></Box>))}</>;
      case "balances":   // the Balances page: "Your balance" card, then the debts and totals
        return <><View style={s.center}><Bar w="30%" h={14} /><Bar w="70%" h={30} /></View><Balances /></>;
      case "balanceCards":   // the Expenses tab's Balances view
        return <Balances />;
      case "expenses":   // the total spent card, the Transactions | Balances switch, then a day's heading and its card of transactions
        return <><Box style={s.payCard}><Bar w="30%" h={16} style={on} /><View style={s.field}><Bar w="25%" h={14} style={on} /><Bar w="65%" h={44} style={on} /></View><Bar w="45%" h={16} style={on} /></Box>
          <Box h={52} r={radius.pill} style={s.switchTrack}><Box h={44} r={radius.pill} style={s.switchPill} /></Box>
          <Row style={{ ...s.rowBetween, ...s.split }}><Bar w="30%" h={12} /><Bar w={64} h={12} /></Row>
          <View style={s.dayCard}>{n(3).map((i) => <Row key={i} style={s.txRow}><Dot /><View style={s.lines}><Bar w="55%" /><Bar w="35%" h={12} /></View><Bar w={64} /></Row>)}</View></>;
      case "expenseDetail":   // the hero card (icon and date, title, amount), the paid-by card, "Split with" and each person's share, all outlined
        return <><View style={[s.outlined, s.inner]}><Row style={s.rowBetween}><Box h={48} r={radius.pill} style={{ width: 48 }} /><Bar w={96} h={14} /></Row><Bar w="50%" h={24} /><Bar w="60%" h={40} /></View>
          <View style={[s.outlined, s.inner]}><Row style={s.rowBetween}><Bar w="20%" h={14} /><Bar w="35%" /></Row><View style={s.hairFull} /><Row style={s.rowBetween}><Bar w="25%" h={14} /><Bar w="35%" /></Row></View>
          <Row style={{ ...s.rowBetween, ...s.split }}><Bar w="28%" /><Box h={28} r={radius.pill} style={{ width: 84 }} /></Row>
          <View style={[s.outlined, s.people]}>{n(3).map((i) => <Row key={i} style={s.personRow}><Dot /><View style={s.lines}><Bar w="40%" /><Bar w="22%" h={12} /></View><Bar w={72} /></Row>)}</View></>;
      case "summaryBody":   // the completed trip page below its header: the total and details, then where to go next
        return <><View style={s.center}><Bar w="55%" h={40} /><Bar w="25%" h={14} /></View><SummaryDetails />
          <View style={s.options}>{n(3).map((i) => <Row key={i} style={s.optionRow}><Dot /><View style={s.lines}><Bar w="40%" /><Bar w="60%" h={12} /></View></Row>)}</View></>;
      case "summaryCards":   // the end-trip page: the total in the middle, two tiles, the settle-up line
        return <><View style={s.center}><Bar w="55%" h={40} /><Bar w="25%" h={14} /></View><SummaryDetails /></>;
      case "expenseForm":   // what it was for and the amount in the middle, then the card of choices
        return <><View style={s.center}><Bar w="50%" h={18} /><Bar w="55%" h={48} /></View><RowsCard count={3} /></>;
      case "payment":   // the amount, who paid whom, and From | To
        return <><View style={s.center}><Bar w="60%" h={48} /><Bar w="35%" /><Bar w="55%" h={12} /></View><RowsCard count={2} dots /></>;
      case "recap": {   // the postcard, the hint under it and the amounts switch
        const w = Math.min(width - space.s20 * 2, 360);
        return <><View style={s.center}><Box h={Math.round(w * CARD_RATIO)} r={radius.card} style={{ width: w }} /><Bar w="40%" h={12} /></View>
          <View style={s.outlined}><Row style={{ ...s.listRow, ...s.pad }}><View style={s.lines}><Bar w="60%" /><Bar w="80%" h={12} /></View><Box h={31} r={radius.pill} style={{ width: 51 }} /></Row></View></>;
      }
      case "settings":   // the trip photo with its button, then labelled boxes
        return <><Row><Box h={96} r={radius.tile} style={{ width: 96 }} /><View style={s.lines}><Bar w="35%" h={14} /><Box h={32} r={radius.pill} style={{ width: 120 }} /></View></Row>
          {n(3).map((i) => <View key={i} style={s.field}><Bar w="25%" h={14} /><Box h={56} r={radius.card} /></View>)}</>;
      case "activity":   // a day's name between two lines, then who did what and when
        return <><View style={s.center}><Bar w={72} h={12} /></View>
          <View>{n(4).map((i) => <Row key={i} style={{ ...s.activityRow, ...(i === 3 ? s.last : null) }}><Dot /><View style={s.lines}><Bar w="90%" /><Bar w="55%" /></View><Bar w={48} h={12} /></Row>)}</View></>;
      case "placeRows":   // picture, name and two lines, and the round +
        return n(5).map((i) => <Row key={i} style={s.placeRow}><Box h={64} r={radius.card} style={{ width: 64 }} /><View style={s.lines}><Bar w="60%" /><Bar w="35%" h={12} /><Bar w="85%" h={12} /></View><Dot /></Row>);
      case "memories":   // a photo (4:3), a line of text and the byline
        return n(2).map((i) => (
          <View key={i} style={[s.outlined, s.memory]}><Box h={Math.round((width - space.s40 - space.s16) * 0.75)} r={radius.card} /><Bar w="70%" /><Row><Box h={24} r={radius.pill} style={{ width: 24 }} /><Bar w="40%" h={12} /></Row></View>));
      case "dayChips":
        return <Row>{n(4).map((i) => <Box key={i} h={32} r={radius.pill} style={{ width: 96 }} />)}</Row>;
      case "greetingName":
        return <Bar w={140} h={22} style={{ marginTop: 2 }} />;
      case "profileName":
        return <View style={s.center}><Bar w="55%" h={32} style={{ borderRadius: 8 }} /></View>;
      case "profileCard":
        return <Box r={radius.sheet} style={s.inner}><Row style={s.rowBetween}><Bar w="20%" h={14} style={on} /><Bar w="45%" h={16} style={on} /></Row><View style={s.line} /><Row style={s.rowBetween}><Bar w="30%" h={14} style={on} /><Bar w="30%" h={16} style={on} /></Row></Box>;
      case "cover":   // the profile's passport cover
        return <Box h={172} r={radius.card} />;
      case "block":
      default:
        return <Box h={140} r={radius.card} />;
    }
  })();

  return (
    <View accessible accessibilityLabel={label} accessibilityRole="progressbar" accessibilityState={{ busy: true }} style={s.wrap}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {body}
      {!reduced && <Animated.View testID="shimmer" pointerEvents="none" style={[s.band, { left: (size.w - BAND) / 2, top: -(size.h / 4) - BAND, height: size.h * 1.5 + BAND * 2 }, glide]} />}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: space.s16, alignSelf: "stretch", overflow: "hidden" },
  band: { position: "absolute", width: BAND, experimental_backgroundImage: shimmer },
  fill: { backgroundColor: color.skeleton, borderCurve: "continuous" },
  row: { flexDirection: "row", alignItems: "center", gap: space.s16 },
  rowBetween: { justifyContent: "space-between" },
  grow: { flex: 1 },
  lines: { flex: 1, gap: space.s8 },
  stack: { gap: space.s8 },   // two lines of fixed width that keep the amount at the far edge
  stampGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: space.s24 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: space.s12, rowGap: space.s24 },
  line: { height: 1, backgroundColor: color.borderNeutral },
  inner: { padding: space.s20, gap: space.s12, justifyContent: "center" },
  cardCenter: { alignItems: "center", justifyContent: "center", gap: space.s8 },
  center: { alignItems: "center", gap: space.s8 },
  avatars: { gap: -space.s8, marginTop: space.s8 },
  section: { marginTop: space.s8 },
  field: { gap: space.s8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.s24 },
  peek: { marginHorizontal: space.s16, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  cardFoot: { alignItems: "center", justifyContent: "flex-end", gap: space.s8, paddingBottom: space.s16 },
  options: { borderRadius: radius.card, borderWidth: 1, borderColor: color.borderNeutral, overflow: "hidden" },
  optionRow: { padding: space.s16 },
  memory: { padding: space.s8, gap: space.s12 },
  spacer: { flex: 1 },
  outlined: { borderWidth: 1, borderColor: color.outline, borderRadius: radius.card, borderCurve: "continuous" },
  debtRow: { gap: space.s12, minHeight: 64, paddingHorizontal: space.s16 },
  personHead: { gap: space.s12, minHeight: 48, padding: space.s16 },
  amounts: { alignItems: "flex-end", gap: space.s8 },
  rowsCard: { borderWidth: 1, borderColor: color.borderNeutral, borderRadius: radius.card, borderCurve: "continuous" },
  formRow: { minHeight: 56, paddingHorizontal: space.s16, paddingVertical: space.s8 },
  hair: { height: 1, backgroundColor: color.borderNeutral, marginHorizontal: space.s16 },
  hairFull: { height: 1, backgroundColor: color.outline },
  tilePair: { gap: space.s12 },
  people: { paddingHorizontal: space.s16 },
  planCard: { backgroundColor: color.softGrey, padding: space.s4 },
  planTime: { paddingHorizontal: space.s12, paddingVertical: space.s12 },
  planInner: { backgroundColor: color.paper, borderRadius: radius.card + space.s4, padding: space.s16, alignItems: "flex-start" },
  listRow: { minHeight: 64 },
  pad: { paddingHorizontal: space.s16 },
  activityRow: { alignItems: "flex-start", paddingVertical: space.s16, borderBottomWidth: 1, borderBottomColor: color.borderNeutral },
  last: { borderBottomWidth: 0 },
  placeRow: { gap: space.s12 },
  switchTrack: { padding: 4, justifyContent: "center" },
  switchPill: { width: "50%", backgroundColor: color.paper },
  payCard: { aspectRatio: 1.586, padding: space.s24, justifyContent: "space-between" },
  dayCard: { borderWidth: 1, borderColor: color.outline, borderRadius: radius.card, borderCurve: "continuous" },
  txRow: { minHeight: 72, paddingHorizontal: space.s16, paddingVertical: space.s16 },
  split: { marginTop: space.s8 },
  personRow: { minHeight: 64, paddingVertical: space.s12 },
});
