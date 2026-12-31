import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { BalancesResult } from "../api/balances";
import { describeBalance } from "../domain/balance";
import { formatMinor } from "../domain/money";
import { haptic } from "../haptics";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { Check, ChevronDown, ChevronRight } from "../icons";
import { motion } from "../theme/motion";
import { color, font, radius, space, type, track } from "../theme/tokens";
import { Alert } from "./Alert";
import { Avatar } from "./Avatar";
import { TextButton } from "./Buttons";
import { Skeleton } from "./Skeleton";

// Shown once the last payment is recorded: a check settles in with a gentle spring and a fade (just a fade with Reduce Motion).
function AllSettled() {
  const reduced = useReducedMotion();   // read here, not in the worklet: the UI thread cannot call plain JS functions
  const p = useSharedValue(0);
  useEffect(() => {
    haptic.success();
    p.value = reduced ? withTiming(1, { duration: motion.fadeMs }) : withSpring(1, motion.settle);
  }, [p, reduced]);
  const from = reduced ? 1 : motion.settledFrom;
  const badge = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value * 2), transform: [{ scale: from + (1 - from) * p.value }] }));
  return (
    <View accessible accessibilityLiveRegion="polite" style={s.settled}>
      <Animated.View style={[s.badge, badge]}><Check size={22} color={color.iconInk} strokeWidth={2} /></Animated.View>
      <Text maxFontSizeMultiplier={1.4} style={s.line}>Everyone's settled up</Text>
    </View>
  );
}

// Who owes whom (tap a payment to record it, where I can), then everyone's net position, each opening to what they paid and their share. It is the
// content of the Balances page and of the Balances view on the Expenses tab, so both always say the same thing. `showMine` adds the big
// "Your balance" card (the tab already has it).
export function BalancesView({ state, tripId, onRetry, showMine = true }: { state: BalancesResult | null; tripId: string; onRetry: () => void; showMine?: boolean }) {
  const router = useRouter();
  const mine = state?.ok ? state.rows.find((r) => r.isMe) : undefined;
  const transfers = state?.ok ? state.transfers : [];
  // I can record a payment I am part of; the trip owner (the organiser) can record any payment, so they can settle up for anyone and guests who have no
  // account. The server allows exactly the same people, and a recorded payment shows who recorded it.
  const canSettle = (t: { from: string; to: string }) => !!state?.ok && (!!mine?.isOwner || t.from === mine?.memberId || t.to === mine?.memberId);

  // Only a trip that had payments to make and now has none earns the moment; a trip that never owed anything does not.
  const hadDebts = useRef(false);
  const [settled, setSettled] = useState(false);
  const [open, setOpen] = useState<string | null>(null);   // whose breakdown is showing
  useEffect(() => {
    if (!state?.ok) return;
    if (transfers.length > 0) { hadDebts.current = true; setSettled(false); }
    else if (hadDebts.current) setSettled(true);
  }, [state, transfers.length]);

  const open_ = (x: { from: string; to: string; amountMinor: number }) => router.push({ pathname: "/trip/[id]/settle", params: { id: tripId, from: x.from, to: x.to, amount: String(x.amountMinor) } });
  const whoIs = (m: string) => (state?.ok ? state.rows.find((r) => r.memberId === m) : undefined);
  const nameOf = (m: string) => whoIs(m)?.name ?? "Someone";

  if (state === null) return <Skeleton label="Loading balances" variant={showMine ? "balances" : "balanceCards"} />;
  if (!state.ok) return (
    <View style={s.gap}>
      <Alert variant="negative" persist>{state.message}</Alert>
      <TextButton label="Retry" onPress={onRetry} />
    </View>
  );
  return (
    <>
      {showMine && mine && (
        <View accessible style={s.mine}>
          <Text maxFontSizeMultiplier={1.3} style={s.mineLabel}>Your balance</Text>
          <Text maxFontSizeMultiplier={1.3} style={s.mineText}>{describeBalance(mine.net, mine.name, true, state.currency.exponent, state.currency.code)}</Text>
        </View>
      )}

      {transfers.length > 0 && (
        <>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[s.section, !showMine && s.sectionFirst]}>Who owes whom</Text>
          <View style={s.debts}>
            {[...transfers].sort((x, y) => Number(y.from === mine?.memberId || y.to === mine?.memberId) - Number(x.from === mine?.memberId || x.to === mine?.memberId)).map((x, i) => {
              const text = x.from === mine?.memberId ? `You owe ${nameOf(x.to)}` : x.to === mine?.memberId ? `${nameOf(x.from)} owes you` : `${nameOf(x.from)} owes ${nameOf(x.to)}`;
              const amount = formatMinor(x.amountMinor, state.currency.exponent, state.currency.code);
              const payer = whoIs(x.from);
              const content = (
                <>
                  <Avatar name={payer?.name ?? ""} uri={payer?.avatarUrl} guest={payer?.guest} size={40} />
                  <Text maxFontSizeMultiplier={1.4} style={s.rowName}>{text}</Text>
                  <Text maxFontSizeMultiplier={1.4} style={s.rowAmount}>{amount}</Text>
                  {canSettle(x) && <ChevronRight size={22} color={color.slate} strokeWidth={2} />}
                </>
              );
              return (
                <View key={`${x.from}-${x.to}`}>
                  {i > 0 && <View style={s.hair} />}
                  {canSettle(x) ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Record a payment: ${text}, ${amount}`}
                  onPress={() => open_(x)} style={({ pressed }) => [s.row, pressed && s.pressed]}>{content}</Pressable>
              ) : (
                <View accessible style={s.row}>{content}</View>
                  )}
                </View>
              );
            })}
          </View>
        </>
      )}

      <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[s.section, !showMine && transfers.length === 0 && s.sectionFirst]}>Everyone's totals</Text>
      <View style={s.cards}>
        {[...state.rows].sort((x, y) => Number(y.isMe) - Number(x.isMe) || y.net - x.net || x.name.localeCompare(y.name)).map((r) => {
          const money = (n: number) => formatMinor(n, state.currency.exponent, state.currency.code);
          const status = r.net > 0 ? `Gets back ${money(r.net)}` : r.net < 0 ? `Owes ${money(-r.net)}` : "Settled up";
          const isOpen = r.memberId === open;
          const signed = (n: number) => `${n < 0 ? "−" : "+"}${money(Math.abs(n))}`;
          const recorded = r.net - (r.paidMinor - r.costMinor);   // payments already recorded: the ledger moves a balance, the expenses alone do not
          const you = r.isMe ? "You" : r.name;
          return (
            <View key={r.memberId} style={s.card}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} accessibilityLabel={`${you}. ${status}`}
                onPress={() => setOpen(isOpen ? null : r.memberId)} style={({ pressed }) => pressed && s.pressed}>
                <View style={s.head}>
                  <Avatar name={r.name} uri={r.avatarUrl} guest={r.guest} size={40} />
                  <Text maxFontSizeMultiplier={1.4} style={s.personName}>{you}</Text>
                  <View style={s.statusCol}>
                    <Text maxFontSizeMultiplier={1.4} style={s.statusLabel}>{r.net > 0 ? "Gets back" : r.net < 0 ? "Owes" : "Settled up"}</Text>
                    {r.net !== 0 && <Text maxFontSizeMultiplier={1.4} style={s.statusAmount}>{money(Math.abs(r.net))}</Text>}
                  </View>
                  <View style={isOpen && s.flip}><ChevronDown size={22} color={color.slate} strokeWidth={2} /></View>
                </View>
              </Pressable>
              {isOpen && (
                <View style={s.panel}>
                  <View style={s.fact}><Text maxFontSizeMultiplier={1.4} style={s.factLabel}>{r.isMe ? "You paid" : `${r.name} paid`}</Text><Text maxFontSizeMultiplier={1.4} style={s.factValue}>{money(r.paidMinor)}</Text></View>
                  <View style={s.fact}><Text maxFontSizeMultiplier={1.4} style={s.factLabel}>{r.isMe ? "Your share" : `${r.name}'s share`}</Text><Text maxFontSizeMultiplier={1.4} style={s.factValue}>{signed(-r.costMinor)}</Text></View>
                  {recorded !== 0 && <View style={s.fact}><Text maxFontSizeMultiplier={1.4} style={s.factLabel}>Payments already recorded</Text><Text maxFontSizeMultiplier={1.4} style={s.factValue}>{signed(recorded)}</Text></View>}
                </View>
              )}
            </View>
          );
        })}
      </View>

      {settled && <AllSettled />}
    </>
  );
}

const s = StyleSheet.create({
  gap: { gap: space.s8 },
  mine: { alignItems: "center", gap: space.s4, paddingVertical: space.s16 },
  mineLabel: { ...type.fieldValue, color: color.charcoal },
  mineText: { ...type.display, textAlign: "center", fontSize: 30, lineHeight: 36, letterSpacing: track(30), color: color.brandBlack, fontVariant: ["tabular-nums"] },
  section: { ...type.fieldValue, fontFamily: font.semibold, color: color.obsidian, marginTop: space.s16, marginBottom: space.s12 },
  cards: { gap: space.s12 },
  card: { padding: space.s16, borderRadius: radius.card, borderCurve: "continuous", borderWidth: 1, borderColor: color.outline },
  head: { flexDirection: "row", alignItems: "center", gap: space.s12, minHeight: 48 },
  personName: { ...type.label, flex: 1, color: color.obsidian },
  statusCol: { alignItems: "flex-end" },
  statusLabel: { ...type.fieldMessage, color: color.slate },
  statusAmount: { ...type.label, fontFamily: font.semibold, color: color.obsidian, fontVariant: ["tabular-nums"] },
  flip: { transform: [{ rotate: "180deg" }] },
  panel: { marginTop: space.s12, gap: space.s4, paddingTop: space.s12, borderTopWidth: 1, borderTopColor: color.outline },
  fact: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.s12, minHeight: 28 },
  factLabel: { ...type.fieldMessage, color: color.slate, flexShrink: 1 },
  factValue: { ...type.label, color: color.obsidian, fontVariant: ["tabular-nums"] },
  debts: { borderRadius: radius.card, borderCurve: "continuous", borderWidth: 1, borderColor: color.outline, overflow: "hidden" },
  hair: { height: 1, backgroundColor: color.outline, marginHorizontal: space.s16 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s12, minHeight: 64, paddingHorizontal: space.s16, paddingVertical: space.s8 },
  rowName: { ...type.fieldValue, flex: 1, color: color.obsidian },
  rowAmount: { ...type.label, color: color.obsidian, fontVariant: ["tabular-nums"], textAlign: "right" },
  pressed: { opacity: 0.7 },
  line: { ...type.fieldValue, flex: 1, color: color.obsidian },
  settled: { flexDirection: "row", alignItems: "center", gap: space.s16, paddingVertical: space.s8 },
  badge: { width: 40, height: 40, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.softGrey, alignItems: "center", justifyContent: "center" },
  sectionFirst: { marginTop: 0 },
});
