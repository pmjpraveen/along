import { Alert } from "../../../src/components/Alert";
import { toast } from "../../../src/stores/toast";
import { haptic } from "../../../src/haptics";
import { playChime } from "../../../src/sound";
import { useReducedMotion } from "../../../src/hooks/useReducedMotion";
import { motion } from "../../../src/theme/motion";
import { Confetti } from "../../../src/components/Confetti";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Info } from "../../../src/icons";
import { Avatar } from "../../../src/components/Avatar";
import { Skeleton } from "../../../src/components/Skeleton";
import { BalancesResult, loadBalances } from "../../../src/api/balances";
import { createSettlement } from "../../../src/api/settlements";
import { AmountInput } from "../../../src/components/AmountInput";
import { BottomSheet } from "../../../src/components/BottomSheet";
import { TextButton } from "../../../src/components/Buttons";
import { formatMinor, parseMinor } from "../../../src/domain/money";
import { color, radius, space, type } from "../../../src/theme/tokens";

// Confirm who pays whom and how much (pre-filled from the suggested payment), then record it. Records are permanent.
export default function Settle() {
  const { id, from, to, amount } = useLocalSearchParams<{ id: string; from: string; to: string; amount: string }>();
  const router = useRouter();
  const key = useRef(`${Date.now()}-${Math.random().toString(36).slice(2)}`).current;
  const [bal, setBal] = useState<BalancesResult | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [open, setOpen] = useState(true);
  const reduced = useReducedMotion();
  const leave = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (leave.current) clearTimeout(leave.current); }, []);

  const load = async () => {
    const r = await loadBalances(id);
    setBal(r);
    if (r.ok) setText((t) => t || formatMinor(Number(amount), r.currency.exponent, r.currency.code).replace(/[^\d.]/g, ""));
  };
  useEffect(() => { load(); }, [id]);

  const nameOf = (m: string) => (bal?.ok ? bal.rows.find((r) => r.memberId === m) : undefined);
  const label = (m: string) => (nameOf(m)?.isMe ? "You" : nameOf(m)?.name ?? "Someone");

  const save = async () => {
    if (busy || !bal?.ok) return;
    const minor = parseMinor(text, bal.currency.exponent);
    if (!minor) return setCheckError("Enter an amount greater than zero.");
    setBusy(true);
    setError(null);
    setCheckError(null);
    const r = await createSettlement({ tripId: id, fromMemberId: from, toMemberId: to, amountMinor: minor, key });
    if (!r.ok) { setBusy(false); return setError(r.message); }
    // Recorded: a chime and a short confetti fall, then back to the balances. Reduce Motion skips the fall and leaves at once; the button stays
    // busy meanwhile so a second tap cannot record it twice.
    haptic.success();
    playChime();
    toast("Payment recorded");
    if (reduced) return close();
    setOpen(false);
    setCelebrate(true);
    leave.current = setTimeout(() => router.back(), motion.confetti.ms);
  };
  // The screen goes once the sheet has left it.
  const close = () => { setOpen(false); leave.current = setTimeout(() => router.back(), motion.exitMs * 2); };

  const symbol = bal?.ok ? formatMinor(0, bal.currency.exponent, bal.currency.code).replace(/[\d.,]/g, "") : "";
  return (
    <View style={s.screen} pointerEvents="box-none">
      <BottomSheet visible={open} onClose={close} title="Record a payment" actionLabel={bal?.ok ? (busy ? "Recording…" : "Record payment") : undefined} onAction={save}>
        {!bal ? (
          <Skeleton label="Loading" variant="payment" />
        ) : !bal.ok ? (
          <View style={s.gap}>
            <Alert variant="negative" persist>{bal.message}</Alert>
            <TextButton label="Retry" onPress={load} />
          </View>
        ) : (
          <>
            <View style={s.hero}>
              <AmountInput hero label="Amount" value={text} onChange={setText} exponent={bal.currency.exponent} symbol={symbol} invalid={!!error} />
              <Text maxFontSizeMultiplier={1.3} style={s.who}>{label(from)} paid {label(to) === "You" ? "you" : label(to)}</Text>
              <Text maxFontSizeMultiplier={1.4} style={s.hint}>Paid less? Change the amount.</Text>
            </View>
            <View style={s.rows}>
              {([["From", from], ["To", to]] as const).map(([side, m], i) => (
                <View key={side}>
                  {i > 0 && <View style={s.hair} />}
                  <View accessible accessibilityLabel={`${side} ${label(m)}`} style={s.row}>
                    <Text maxFontSizeMultiplier={1.3} style={s.rowLabel}>{side}</Text>
                    <Text maxFontSizeMultiplier={1.3} style={s.rowValue}>{label(m)}</Text>
                    <Avatar name={nameOf(m)?.name ?? ""} uri={nameOf(m)?.avatarUrl} guest={nameOf(m)?.guest} size={32} />
                  </View>
                </View>
              ))}
            </View>
            <View accessible style={s.note}>
              <Info size={20} color={color.slate} strokeWidth={2} />
              <Text maxFontSizeMultiplier={1.4} style={s.noteText}>This only records a payment that already happened. It can't be changed once saved.</Text>
            </View>
            {checkError && <Alert variant="negative" inline onClose={() => setCheckError(null)}>{checkError}</Alert>}
            {error && <Alert variant="negative" inline onClose={() => setError(null)}>{error}</Alert>}
          </>
        )}
      </BottomSheet>
      {celebrate && <Confetti />}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  gap: { gap: space.s8 },
  hero: { alignItems: "center", gap: space.s4, paddingBottom: space.s8 },
  who: { ...type.label, fontSize: 18, color: color.obsidian, textAlign: "center" },
  hint: { ...type.fieldMessage, color: color.slate },
  rows: { borderRadius: radius.card, borderCurve: "continuous", borderWidth: 1, borderColor: color.borderNeutral, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: space.s12, minHeight: 56, paddingHorizontal: space.s16, paddingVertical: space.s8 },
  rowLabel: { ...type.fieldValue, color: color.charcoal },
  rowValue: { ...type.label, flex: 1, color: color.obsidian, textAlign: "right" },
  hair: { height: 1, backgroundColor: color.borderNeutral, marginHorizontal: space.s16 },
  note: { flexDirection: "row", alignItems: "flex-start", gap: space.s8, paddingVertical: space.s8 },
  noteText: { ...type.fieldMessage, flex: 1, color: color.slate },
});
