import { useFocusEffect, useGlobalSearchParams, useRouter } from "expo-router";
import { PINNED_BACK_H, PinnedBack, useScrollY } from "../../../../src/components/PinnedBack";
import Animated from "react-native-reanimated";
import { Skeleton } from "../../../../src/components/Skeleton";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SwipeToDelete } from "../../../../src/components/SwipeToDelete";
import { Dialog } from "../../../../src/components/Dialog";
import { haptic } from "../../../../src/haptics";
import { toast } from "../../../../src/stores/toast";
import { BalancesView } from "../../../../src/components/BalancesView";
import { SegmentedControl } from "../../../../src/components/SegmentedControl";
import { ReactNode, useCallback, useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Share2 } from "../../../../src/glyphs";
import { Pressable } from "../../../../src/components/Pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BalancesResult, loadBalances } from "../../../../src/api/balances";
import { deleteExpense, ExpensesResult, listExpenses, loadExpenseAccess } from "../../../../src/api/expenses";
import { Alert } from "../../../../src/components/Alert";
import { glossFill, PrimaryButton, TextButton } from "../../../../src/components/Buttons";
import { CategoryIcon } from "../../../../src/components/CategoryIcon";
import { short } from "../../../../src/domain/trip";
import { groupByDay } from "../../../../src/domain/expenseDays";
import { describeBalance } from "../../../../src/domain/balance";
import { expenseLine } from "../../../../src/domain/expense";
import { formatMinor, moneyParts } from "../../../../src/domain/money";
import { useTripRealtime } from "../../../../src/hooks/useTripRealtime";
import { usePullToRefresh } from "../../../../src/hooks/usePullToRefresh";
import { discardQueued, useQueue } from "../../../../src/offline/sync";
import { color, font, radius, shadow, space, type, track, iconButtonFill } from "../../../../src/theme/tokens";
import { AlongLogo } from "../../../../src/components/AlongLogo";
import { CardPattern } from "../../../../src/components/CardPattern";
import { Card } from "../../../../src/components/Card";
import { ExportSheet } from "../../../../src/components/ExportSheet";

// The trip's money: what the trip has cost in total and who is in it, then every expense as a row (category, name, what it means for
// me, amount). Tapping a row opens the expense with its split.
export default function Expenses() {
  const { id } = useGlobalSearchParams<{ id: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { scrollY, onScroll } = useScrollY();
  const barH = top + space.s16 + PINNED_BACK_H + space.s8;   // the pinned back button's strip: the list scrolls below it, so a sticky day band parks under it
  const router = useRouter();
  const [state, setState] = useState<ExpensesResult | null>(null);
  const [bal, setBal] = useState<BalancesResult | null>(null);
  const [canAdd, setCanAdd] = useState(true);
  const [deleting, setDeleting] = useState<{ id: string; title: string } | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [view, setView] = useState<"transactions" | "balances">("transactions");
  const [exporting, setExporting] = useState(false);
  const load = useCallback(async () => {
    const [e, b, access] = await Promise.all([listExpenses(id), loadBalances(id), loadExpenseAccess(id)]);
    setState(e);
    setBal(b);
    setCanAdd(access);
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const pull = usePullToRefresh(load);
  // Live: another member's expense, split or payment refreshes this screen without a pull.
  useTripRealtime(id, ["expenses", "expense_participants", "settlements"], load);
  // Expenses saved on this phone while offline, shown where they will land, until the server confirms them.
  const queued = useQueue((s) => s.items).filter((i) => i.payload.tripId === id);
  const queuedCount = queued.length;
  useEffect(() => { if (queuedCount >= 0) load(); }, [queuedCount, load]);
  const closeDelete = () => { setDeleting(null); setDeleteError(null); };
  const confirmDelete = async () => {
    if (!deleting || deleteBusy) return;
    setDeleteBusy(true);
    const r = await deleteExpense(deleting.id);
    setDeleteBusy(false);
    if (!r.ok) { haptic.warn(); return setDeleteError(r.message); }
    haptic.success();
    toast("Expense deleted");
    setDeleting(null);
    load();
  };
  const add = () => router.push({ pathname: "/trip/[id]/add-expense", params: { id } });
  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  // A queued expense that the server refused for good is a critical banner: it says what failed, why, and offers Discard.
  const queuedRows = queued.map((q) => q.status === "failed" ? (
    <Alert key={q.key} variant="critical" title={`Couldn't sync ${q.payload.title}`} actionLabel={`Discard ${q.payload.title}`}
      onAction={() => discardQueued(q.key)}>
      {q.error ?? "That didn't go through."}
    </Alert>
  ) : (
    <Card key={q.key} accessible style={s.queued}>
      <View style={s.queuedRow}>
        <Text maxFontSizeMultiplier={1.4} style={s.title}>{q.payload.title}</Text>
        <Text maxFontSizeMultiplier={1.4} style={s.amount}>{state?.ok ? formatMinor(q.payload.amountMinor, state.currency.exponent, state.currency.code) : ""}</Text>
      </View>
      <Text maxFontSizeMultiplier={1.4} style={s.sub}>Saved on your phone. It'll sync when you're back online.</Text>
    </Card>
  ));

  const ok = state?.ok ? state : null;
  const total = ok ? ok.expenses.reduce((sum, e) => sum + e.amount_minor, 0) : 0;
  const parts = moneyParts(total, ok?.currency.exponent ?? 2, ok?.currency.code ?? "INR");
  const mine = bal?.ok ? bal.rows.find((r) => r.isMe) : undefined;

  // Everything under the page title as direct children of the scroll view, so each day's band can be a sticky header: it parks just under the back
  // button while that day's transactions scroll beneath it, and the next day's band pushes it away when it arrives.
  const items: ReactNode[] = [];
  const sticky: number[] = [];
  if (state === null) {
    items.push(<Skeleton key="skeleton" label="Loading expenses" variant="expenses" />);
  } else if (!ok) {
    items.push(
      <View key="error" style={s.gap}>
        <Alert variant="negative" persist>{(state as { message: string }).message}</Alert>
        <TextButton label="Retry" onPress={load} />
      </View>);
  } else {
    const isEmpty = ok.expenses.length === 0 && queuedCount === 0;
    if (!isEmpty) items.push(
      <View key="summary-wrap" style={s.gap16}>
        {/* Shaped like a payment card (85.6 x 54), and no shorter when large text needs more room. */}
        <View style={[s.summary, { minHeight: (screenW - space.s20 * 2) / 1.586 }]}>
          <CardPattern>
            <View style={s.watermark}><AlongLogo width={(screenW - space.s20 * 2) * 1.05} /></View>
          </CardPattern>
          <View style={s.cardTop}>
            <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={s.cardName}>{ok.trip?.name ?? ""}</Text>
          </View>
          <View accessible accessibilityLabel={`Total expenses ${formatMinor(total, ok.currency.exponent, ok.currency.code)}`} style={s.inner}>
            <Text maxFontSizeMultiplier={1.3} style={s.innerLabel}>Total spent</Text>
            <View accessible accessibilityLabel={formatMinor(total, ok.currency.exponent, ok.currency.code)} style={s.amountRow}>
              <Text maxFontSizeMultiplier={1.2} style={s.symbol}>{parts.prefix}</Text>
              <Text maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={s.total}>{parts.whole}{parts.frac}</Text>
            </View>
          </View>
          {mine && bal?.ok && <Text maxFontSizeMultiplier={1.4} style={s.balance}>{describeBalance(mine.net, mine.name, true, bal.currency.exponent, bal.currency.code)}</Text>}
        </View>
      </View>);
    if (ok.expenses.length === 0 && queuedCount === 0) {
      items.push(
              <View key="empty" style={s.empty}>
                <Image accessible accessibilityRole="image" accessibilityLabel="A receipt, a calculator and some coins" accessibilityIgnoresInvertColors source={require("../../../../assets/illustrations/no-expenses.webp")} style={s.emptyImage} resizeMode="contain" />
                <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.emptyTitle}>No expenses yet</Text>
                <Text maxFontSizeMultiplier={1.4} style={s.emptyBody}>{canAdd ? "Add what you paid and split it in seconds." : "No expenses were added. This trip is completed, so only the owner can add one."}</Text>
                {canAdd && <View style={s.emptyAction}><PrimaryButton label="Add expense" onPress={add} /></View>}
              </View>
      );
    } else {
      items.push(
        <SegmentedControl key="switch" accessibilityLabel="Show" value={view} onChange={setView}
          options={[{ value: "transactions", label: "Transactions" }, { value: "balances", label: "Balances" }]} />);
      if (view === "balances") {
        items.push(<View key="balances"><BalancesView state={bal} tripId={id} onRetry={load} showMine={false} /></View>);
      } else {
        items.push(...queuedRows);
        for (const g of groupByDay(ok.expenses, ok.trip?.start, ok.trip?.end)) {
          const heading = g.outside === "before" ? "Before the trip" : g.outside === "after" ? "After the trip" : g.dayNumber ? `Day ${g.dayNumber} · ${short(g.date!)}` : short(g.date!);
          const dayTotal = formatMinor(g.totalMinor, ok.currency.exponent, ok.currency.code);
          sticky.push(items.length + 1);   // +1: the page title is the first child
          items.push(
            <View key={`day-${g.key}`} accessible accessibilityRole="header" accessibilityLabel={`${heading}, ${dayTotal}`} style={[s.dayBand, { width: screenW }]}>
              <View style={s.dayInner}>
                <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={s.dayTitle}>{heading}</Text>
                <Text maxFontSizeMultiplier={1.3} style={s.dayTotal}>{dayTotal}</Text>
              </View>
            </View>);
          items.push(
            <View key={`rows-${g.key}`} style={s.dayRows}>
              {g.expenses.map((e, i) => {
                    const line = expenseLine({ meId: ok.meId ?? null, paidById: e.paidById ?? "", addedById: e.addedById ?? "", paidBy: e.paidBy, addedBy: e.addedBy, myShareMinor: e.myShareMinor ?? 0 });
                    const amount = formatMinor(e.amount_minor, ok.currency.exponent, ok.currency.code);
                    const row = (
                      <Pressable accessibilityRole="button" accessibilityLabel={`${e.title}, ${line}, ${amount}`}
                        accessibilityActions={e.canEdit ? [{ name: "delete", label: `Delete ${e.title}` }] : undefined}
                        onAccessibilityAction={() => { if (e.canEdit) { setDeleteError(null); setDeleting({ id: e.id, title: e.title }); } }}
                        onPress={() => router.push({ pathname: "/trip/[id]/expense", params: { id, expenseId: e.id } })}
                        style={({ pressed }) => [s.tx, pressed && s.pressed]}>
                        <CategoryIcon category={e.category} tinted />
                        <View style={s.txText}>
                          <Text maxFontSizeMultiplier={1.4} style={s.title}>{e.title}</Text>
                          <Text maxFontSizeMultiplier={1.4} style={s.sub}>{line}</Text>
                        </View>
                        <Text maxFontSizeMultiplier={1.4} style={s.amount}>{amount}</Text>
                      </Pressable>
                    );
                    // Only the person who added an expense, or the trip owner, can swipe a row to delete it (the server enforces the same rule).
                    return (<View key={e.id}>{e.canEdit ? (
                      <SwipeToDelete label={`Delete ${e.title}`} onDelete={() => { setDeleteError(null); setDeleting({ id: e.id, title: e.title }); }}>{row}</SwipeToDelete>
                    ) : row}{i < g.expenses.length - 1 && <View style={s.divider} />}</View>);
                  })}
            </View>);
        }
      }
    }
  }

  return (
    <GestureHandlerRootView style={s.screen}>
      <Animated.ScrollView testID="expenses-scroll" onScroll={onScroll} scrollEventThrottle={16} style={[s.scroll, { marginTop: barH }]} contentInsetAdjustmentBehavior="never" refreshControl={pull}
        stickyHeaderIndices={sticky} contentContainerStyle={[s.content, { paddingTop: space.s8, paddingBottom: bottom + space.s64 + space.s32 }]}>
        <View style={s.titleRow}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.15} style={s.heading}>Expenses</Text>
          {ok && ok.expenses.length > 0 ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Export expenses" onPress={() => setExporting(true)} style={s.round}>
              <Share2 size={22} color={color.obsidian} strokeWidth={1.75} />
            </Pressable>
          ) : null}
        </View>
        {items}
      </Animated.ScrollView>
      <PinnedBack onPress={back} scrollY={scrollY} />
      <ExportSheet visible={exporting} onClose={() => setExporting(false)} tripId={id} />
      <Dialog visible={!!deleting} onClose={closeDelete} title={`Delete ${deleting?.title ?? "expense"}?`} subheader="It's removed for everyone on the trip"
        body={deleteError ?? "Everyone's balances will update. Payments already recorded stay as they are. This can't be undone."}
        actionLabel={deleteBusy ? "Deleting…" : "Delete"} actionType="destructive" onAction={confirmDelete} actionBusy={deleteBusy}
        secondaryLabel="Keep" onSecondary={closeDelete} />
    </GestureHandlerRootView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  scroll: { flex: 1 },
  content: { paddingHorizontal: space.s20, gap: space.s16 },
  round: { width: 48, height: 48, borderRadius: radius.pill, borderCurve: "continuous", ...iconButtonFill, alignItems: "center", justifyContent: "center" },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s12, minHeight: 48 },
  heading: { flexShrink: 1, ...type.display, fontSize: 30, lineHeight: 36, letterSpacing: track(30), color: color.obsidian, marginTop: 0 },
  gap: { gap: space.s8 },
  empty: { alignItems: "center", gap: space.s8, paddingTop: space.s32 },
  emptyImage: { width: 240, height: 219, marginBottom: space.s16 },
  emptyTitle: { ...type.sheetTitle, fontSize: 24, lineHeight: 30, letterSpacing: track(24), textAlign: "center", color: color.obsidian },
  emptyBody: { ...type.fieldValue, textAlign: "center", color: color.slate },
  emptyAction: { alignSelf: "stretch", marginTop: space.s24 },
  gap16: { gap: space.s16 },
  divider: { height: 1, marginHorizontal: space.s16, backgroundColor: color.borderNeutral },   // inset, like the guest list
  dayRows: { marginTop: -space.s16, borderWidth: 1, borderColor: color.outline, borderRadius: radius.card, borderCurve: "continuous", overflow: "hidden" },   // the day's card, up against its heading; a swiped row is clipped to it
  // The day band, a sticky header. React Native gives a sticky header's own style to a wrapper and replaces the header's style with a plain flex: 1, so
  // the band holds only its colour and size, and one inner view that fills it holds the row (that is what centres the texts vertically). It has no
  // margin (a negative one would crop it); the day's rows pull themselves up against it instead.
  dayBand: { minHeight: 48, marginLeft: -space.s20, paddingHorizontal: space.s20, backgroundColor: color.paper },
  dayInner: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s12 },
  dayTitle: { ...type.fieldMessage, fontSize: 12, lineHeight: 18, textTransform: "uppercase", fontFamily: font.bold, letterSpacing: 1, flex: 1, color: color.obsidian, fontVariant: ["tabular-nums"] },
  dayTotal: { ...type.fieldMessage, fontSize: 12, lineHeight: 18, textTransform: "uppercase", fontFamily: font.bold, letterSpacing: 1, textAlign: "right", color: color.charcoal, fontVariant: ["tabular-nums"] },
  summary: { ...glossFill, overflow: "hidden", justifyContent: "space-between", gap: space.s16, padding: space.s24, borderRadius: radius.card, borderCurve: "continuous", ...shadow.itemLight },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s12 },
  cardName: { ...type.label, flex: 1, color: color.paper },
  watermark: { position: "absolute", right: -space.s24, bottom: 0 },
  inner: { gap: space.s4 },
  innerLabel: { ...type.fieldMessage, color: color.paper, opacity: 0.7 },
  amountRow: { flexDirection: "row", alignItems: "flex-start", gap: space.s4 },
  symbol: { ...type.display, fontSize: 26, lineHeight: 32, marginTop: space.s4, color: color.paper },
  total: { flexShrink: 1, ...type.display, fontSize: 44, lineHeight: 52, letterSpacing: track(44), color: color.paper, fontVariant: ["tabular-nums"] },
  balance: { ...type.label, color: color.paper },
  section: { ...type.fieldValue, color: color.charcoal, marginTop: space.s16 },
  // Opaque, so the red Delete behind a swiped row stays hidden until the row is moved.
  tx: { flexDirection: "row", alignItems: "center", gap: space.s16, minHeight: 72, paddingVertical: space.s16, paddingHorizontal: space.s16, backgroundColor: color.paper },
  pressed: { backgroundColor: color.softGrey },
  txText: { flex: 1, gap: 2 },
  title: { ...type.label, fontSize: 17, letterSpacing: track(17), lineHeight: 24, color: color.obsidian },
  sub: { ...type.fieldMessage, color: color.slate },
  amount: { ...type.label, fontSize: 17, letterSpacing: track(17), color: color.obsidian, fontVariant: ["tabular-nums"] },
  queued: { borderStyle: "dashed", borderColor: color.slate },
  queuedRow: { flexDirection: "row", justifyContent: "space-between", gap: space.s12 },
  body: { ...type.fieldValue, color: color.charcoal },
});
