import { Alert } from "../../../src/components/Alert";
import { Skeleton } from "../../../src/components/Skeleton";
import { toast } from "../../../src/stores/toast";
import { Avatar, AvatarGroup } from "../../../src/components/Avatar";
import { SegmentedControl } from "../../../src/components/SegmentedControl";
import { Perforation, Ticket } from "../../../src/components/Ticket";
import { SplitSummary } from "../../../src/components/SplitSummary";
import { Chip } from "../../../src/components/Chip";
import { haptic } from "../../../src/haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronDown, Plus, X } from "../../../src/icons";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { reduceMotionNow } from "../../../src/motionPref";
import { motion } from "../../../src/theme/motion";
import { Pressable } from "../../../src/components/Pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createExpense, ExpenseDetail, FormData, loadExpense, loadExpenseAccess, loadExpenseForm, updateExpense } from "../../../src/api/expenses";
import { BillItems } from "../../../src/components/BillItems";
import { ExpenseItem } from "../../../src/api/expenses";
import { scanBill } from "../../../src/scanBill";
import { queueExpense } from "../../../src/offline/sync";
import { FieldLabel, FieldMessage, TextField } from "../../../src/components/TextField";
import { Button, TextButton } from "../../../src/components/Buttons";
import { CustomAmounts } from "../../../src/components/CustomAmounts";
import { ParticipantPicker } from "../../../src/components/ParticipantPicker";
import { PayerPicker } from "../../../src/components/PayerPicker";
import { AmountInput } from "../../../src/components/AmountInput";
import { formatMinor, parseMinor } from "../../../src/domain/money";
import { customError, customRemaining, customShares, formatPercent, percentError, shareSummary, sharesError, splitEqual, splitPercentage, splitShares } from "../../../src/domain/split";
import { short, toIso } from "../../../src/domain/trip";
import { expenseDayChoices } from "../../../src/domain/expenseDays";
import { BottomSheet } from "../../../src/components/BottomSheet";
import { Calendar } from "../../../src/components/Calendar";
import { color, font, radius, space, splitColors, type } from "../../../src/theme/tokens";

type Method = "equal" | "custom" | "percentage" | "shares";
const METHODS: { key: Method; label: string }[] = [
  { key: "equal", label: "Equally" }, { key: "custom", label: "Amounts" }, { key: "percentage", label: "Percent" }, { key: "shares", label: "Shares" },
];

// Add and edit share this screen: with an expenseId it loads that expense, and Save sends the version it opened.
// Default path: amount + title + Save. Payer is me and everyone in the trip shares equally; the payer picker is opt-in, the participant picker is opt-in too.
// The amount fields for Custom, Percentage and Shares fade in rather than appearing at once (opacity only; none with Reduce Motion).
const fade = () => (reduceMotionNow() ? undefined : FadeIn.duration(motion.fadeMs));

export default function AddExpense() {
  const { id, expenseId } = useLocalSearchParams<{ id: string; expenseId?: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const router = useRouter();
  const key = useRef(`${Date.now()}-${Math.random().toString(36).slice(2)}`).current;
  const [form, setForm] = useState<FormData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [title, setTitle] = useState("");
  const [errors, setErrors] = useState<{ amount?: string; title?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [payerId, setPayerId] = useState<string | null>(null);
  const [pickingPayer, setPickingPayer] = useState(false);
  const [splitWith, setSplitWith] = useState<string[] | null>(null);
  const [pickingSplit, setPickingSplit] = useState(false);
  const [method, setMethod] = useState<Method>("equal");
  const [customText, setCustomText] = useState<Record<string, string>>({});
  const [percentText, setPercentText] = useState<Record<string, string>>({});
  const [sharesText, setSharesText] = useState<Record<string, string>>({});
  const [date, setDate] = useState(() => toIso(new Date()));
  const [pickingDate, setPickingDate] = useState(false);
  const [editing, setEditing] = useState<ExpenseDetail | null>(null);
  const [items, setItems] = useState<ExpenseItem[]>([]);

  const load = async () => {
    setLoadError(null);
    const r = await loadExpenseForm(id);
    if (!r.ok) return setLoadError(r.message);
    const { currency } = r.data;
    if (!expenseId && !(await loadExpenseAccess(id))) return setLoadError("This trip is completed, so only the owner can add expenses.");
    setForm(r.data);
    if (!expenseId) {
      setPayerId((p) => p ?? r.data.members.find((m) => m.isMe)?.id ?? null);
      setSplitWith((w) => w ?? r.data.members.map((m) => m.id));
      return;
    }
    const e = await loadExpense(expenseId);
    if (!e.ok) return setLoadError(e.message);
    const x = e.expense;
    const plain = (minor: number) => formatMinor(minor, currency.exponent, currency.code).replace(/[^\d.]/g, "");
    setEditing(x);
    setItems(x.items);
    setTitle(x.title);
    setAmount(plain(x.amountMinor));
    setDate(x.date);
    setPayerId(x.paidBy);
    setMethod(x.method);
    setSplitWith(x.people.map((p) => p.memberId));
    setCustomText(Object.fromEntries(x.people.map((p) => [p.memberId, plain(p.owedMinor)])));
    setPercentText(Object.fromEntries(x.people.map((p) => [p.memberId, formatPercent(p.value ?? 0)])));
    setSharesText(Object.fromEntries(x.people.map((p) => [p.memberId, String(p.value ?? 1)])));
  };
  useEffect(() => { load(); }, [id]);

  // Fills amount, title and date from a picture of the bill; the person checks them and saves as usual. Nothing is saved here.
  const [scanning, setScanning] = useState(false);
  const scan = async (source: "camera" | "library") => {
    if (!form || scanning) return;
    setScanning(true);
    const r = await scanBill(form.currency.exponent, source);
    setScanning(false);
    if (!r) return;
    if (!r.ok) return toast(r.message);
    const { amountMinor, title: t, date: d, items: found } = r.guess;
    if (found?.length) setItems(found);
    if (amountMinor) { setAmount(formatMinor(amountMinor, form.currency.exponent, form.currency.code).replace(/[^\d.]/g, "")); setErrors((e) => ({ ...e, amount: undefined })); }
    if (t && !title.trim()) { setTitle(t); setErrors((e) => ({ ...e, title: undefined })); }
    if (d) setDate(d);
    toast(amountMinor ? "Filled from the bill. Check the amount." : "Read some details. Fill in the amount.");
  };

  const save = async () => {
    if (busy || !form) return;
    const minor = parseMinor(amount, form.currency.exponent);
    const e = { ...(minor ? {} : { amount: "Enter an amount greater than zero." }), ...(title.trim() ? {} : { title: "What was this for?" }) };
    setErrors(e);
    setFormError(null);
    if (!minor || Object.keys(e).length) return;
    if (!splitWith?.length) return setFormError("Choose who's sharing this expense.");
    const custom = method === "custom" ? customShares(enteredMinor) : null;
    const customProblem = custom ? customError(minor, custom, form.currency.exponent, form.currency.code) : null;
    if (customProblem) return setFormError(customProblem);
    const percentProblem = method === "percentage" ? percentError(enteredBp) : null;
    if (percentProblem) return setFormError(percentProblem);
    const sharesProblem = method === "shares" ? sharesError(enteredShares) : null;
    if (sharesProblem) return setFormError(sharesProblem);
    setBusy(true);
    const common = {
      title, amountMinor: minor, date, method, ...(items.length || editing?.items.length ? { items } : {}),
      split: custom ?? (method === "percentage" ? splitPercentage(minor, enteredBp) : method === "shares" ? splitShares(minor, enteredShares) : splitEqual(minor, splitWith)),
      ...(method === "percentage" && { values: enteredBp }), ...(method === "shares" && { values: enteredShares }),
    };
    const r = editing
      ? await updateExpense({ ...common, expenseId: editing.id, version: editing.version, paidBy: payerId ?? editing.paidBy })
      : await createExpense({ ...common, tripId: id, key, ...(payerId && payerId !== me?.id && { paidBy: payerId }) });
    // No connection: keep the expense on this phone with its idempotency key; it syncs once when the connection returns.
    if (!editing && !r.ok && r.retry) await queueExpense({ ...common, tripId: id, key, ...(payerId && payerId !== me?.id && { paidBy: payerId }) });
    setBusy(false);
    if (r.ok || (!editing && !r.ok && r.retry)) { haptic.success(); toast(r.ok ? (editing ? "Expense updated" : "Expense saved") : "Saved on your phone. It'll sync when you're back online."); router.back(); }
    else { haptic.warn(); setFormError(r.message); }
  };

  // Live equal split: recomputed on every amount or participant change, so the numbers are never stale.
  const liveMinor = form ? parseMinor(amount, form.currency.exponent) : null;
  const shares = liveMinor && splitWith?.length ? splitEqual(liveMinor, splitWith) : null;
  const amounts = form && shares ? Object.fromEntries(shares.map((x) => [x.memberId, formatMinor(x.owedMinor, form.currency.exponent, form.currency.code)])) : undefined;
  // Custom mode: what each selected person was typed, in minor units (blank = 0).
  const enteredMinor: Record<string, number> = Object.fromEntries((splitWith ?? []).map((id) => [id, form ? parseMinor(customText[id] ?? "", form.currency.exponent) ?? 0 : 0]));
  const customLeft = liveMinor ? customRemaining(liveMinor, Object.values(enteredMinor)) : null;
  const customStatus = customLeft === null || !form ? null
    : customLeft === 0 ? "Fully assigned"
    : customError(liveMinor!, customShares(enteredMinor), form.currency.exponent, form.currency.code);
  // Percent mode: basis points typed per selected person (33.33 -> 3333); blank = 0.
  const enteredBp: Record<string, number> = Object.fromEntries((splitWith ?? []).map((id) => [id, parseMinor(percentText[id] ?? "", 2) ?? 0]));
  const bpTotal = Object.values(enteredBp).reduce((t, x) => t + x, 0);
  const percentStatus = bpTotal === 0 ? null : percentError(enteredBp) ?? "Totals 100%";
  // Shares mode: whole-number shares per selected person (blank = 0 = left out); amounts follow live.
  const enteredShares: Record<string, number> = Object.fromEntries((splitWith ?? []).map((id) => [id, parseMinor(sharesText[id] ?? "", 0) ?? 0]));
  const shareTotal = Object.values(enteredShares).reduce((t, x) => t + x, 0);
  const shareAmounts = form && liveMinor && shareTotal > 0
    ? Object.fromEntries(splitShares(liveMinor, enteredShares).map((x) => [x.memberId, formatMinor(x.owedMinor, form.currency.exponent, form.currency.code)])) : undefined;
  const switchMethod = (m: Method) => {
    setMethod(m);
    if (m === "shares" && splitWith?.length) setSharesText(Object.fromEntries(splitWith.map((id) => [id, "1"])));
    if (m === "percentage" && splitWith?.length) {
      setPercentText(Object.fromEntries(splitEqual(10000, splitWith).map((x) => [x.memberId, formatPercent(x.owedMinor)])));
    }
    if (m === "custom" && shares && form) {
      setCustomText(Object.fromEntries(shares.map((x) => [x.memberId, formatMinor(x.owedMinor, form.currency.exponent, form.currency.code).replace(/[^\d.]/g, "")])));
    }
  };
  const me = form?.members.find((m) => m.isMe);
  const payer = form?.members.find((m) => m.id === payerId);
  const symbol = form ? formatMinor(0, form.currency.exponent, form.currency.code).replace(/[\d.,]/g, "") : "";
  const splitPeople = form ? form.members.filter((m) => splitWith?.includes(m.id)) : [];
  const cPeople = splitPeople.map((m, i) => ({ id: m.id, name: m.isMe ? "You" : m.name, uri: m.uri, guest: m.guest, tint: splitColors[i % splitColors.length] }));
  // What each person takes, for the bar in the summary card, in the unit of the chosen method.
  const weights: Record<string, number> = method === "equal" ? Object.fromEntries((shares ?? []).map((x) => [x.memberId, x.owedMinor]))
    : method === "custom" ? enteredMinor : method === "percentage" ? enteredBp : enteredShares;
  const money = (minor: number) => (form ? formatMinor(minor, form.currency.exponent, form.currency.code) : "");
  const summary = !form ? null
    : method === "equal" ? (shares ? { label: "Each person pays", value: shareSummary(shares, form.currency.exponent, form.currency.code), total: liveMinor ?? 0 } : null)
    : method === "custom" ? (liveMinor ? { label: (customLeft ?? 0) < 0 ? "Over by" : "Left to assign", value: money(Math.abs(customLeft ?? 0)), total: liveMinor } : null)
    : method === "percentage" ? { label: bpTotal > 10000 ? "Over by" : "Left to assign", value: `${formatPercent(Math.abs(10000 - bpTotal))}%`, total: 10000 }
    : { label: "Total shares", value: `${shareTotal} ${shareTotal === 1 ? "share" : "shares"}`, total: shareTotal };
  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={space.s4} style={s.close}>
          <X size={22} color={color.iconInk} strokeWidth={2} />
        </Pressable>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={s.heading}>{expenseId ? "Edit expense" : "Add expense"}</Text>
        {loadError ? (
          <View style={s.field}>
            <Alert variant="negative" persist>{loadError}</Alert>
            <TextButton label="Retry" onPress={load} />
          </View>
        ) : !form ? (
          <Skeleton label="Loading" variant="fields" />
        ) : (
          <>
            {!expenseId && (
              <View style={s.scanRow}>
                <TextButton label={scanning ? "Reading the bill…" : "Take photo of bill"} onPress={() => scan("camera")} disabled={scanning} />
                {!scanning && <TextButton label="Choose image" onPress={() => scan("library")} />}
              </View>
            )}
            <Ticket>
            <View style={s.hero}>
              <TextInput accessibilityLabel="Title" placeholder="What was it for?" placeholderTextColor={color.slate} value={title} onChangeText={setTitle} autoCapitalize="sentences"
                maxFontSizeMultiplier={1.3} style={s.heroTitle} />
              {errors.title && <FieldMessage status="error">{errors.title}</FieldMessage>}
              <Text maxFontSizeMultiplier={1.3} style={s.heroLabel}>Total</Text>
              <AmountInput hero label="Amount" value={amount} onChange={setAmount} exponent={form.currency.exponent} symbol={symbol} invalid={!!errors.amount} />
              {errors.amount && <FieldMessage status="error">{errors.amount}</FieldMessage>}
            </View>
            {form.trip && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll} contentContainerStyle={s.chips} accessibilityRole="tablist" accessibilityLabel="Day">
                {expenseDayChoices(form.trip.start, form.trip.end, date).map((c) => (
                  <Chip key={c.date} role="tab" label={c.dayNumber ? `${short(c.date)} - Day ${c.dayNumber}` : short(c.date)} accessibilityLabel={c.dayNumber ? `Day ${c.dayNumber}, ${short(c.date)}` : short(c.date)}
                    selected={c.date === date} onPress={() => setDate(c.date)} fill={color.creamLift} />
                ))}
                <Chip role="tab" label="Other date" selected={false} onPress={() => setPickingDate(true)} fill={color.creamLift} />
              </ScrollView>
            )}
            {items.length > 0 && <BillItems items={items} exponent={form.currency.exponent} code={form.currency.code} onClear={() => setItems([])} />}
            {pickingPayer ? (
              <View style={s.field}>
                <FieldLabel>Paid by</FieldLabel>
                <PayerPicker members={form.members} selected={payerId ?? ""} onChange={(id) => { setPayerId(id); setPickingPayer(false); }} />
              </View>
            ) : (
              <Pressable accessibilityRole="button" accessibilityLabel={`${payer?.isMe || !payer ? "You" : payer.name} paid. Change who paid`} onPress={() => setPickingPayer(true)} style={s.paidBy}>
                <Avatar name={payer?.name ?? ""} uri={payer?.uri} guest={payer?.guest} tint={splitColors[Math.max(splitPeople.findIndex((m) => m.id === payerId), 0) % splitColors.length]} size={32} />
                <Text maxFontSizeMultiplier={1.3} style={s.paidText}>Paid by {payer?.isMe || !payer ? "you" : payer.name}</Text>
                <ChevronDown size={22} color={color.iconInk} strokeWidth={2} />
              </Pressable>
            )}

            <Perforation />
            <View style={s.withSection}>
              <View style={s.withHead}>
                <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.cardTitle}>Split with</Text>
                <Text maxFontSizeMultiplier={1.3} style={s.count}>{splitPeople.length} {splitPeople.length === 1 ? "person" : "people"}</Text>
              </View>
              <View style={s.stack}>
                <View style={s.stackPill}>
                  <AvatarGroup people={splitPeople.map((m, i) => ({ name: m.name, uri: m.uri, guest: m.guest, tint: splitColors[i % splitColors.length] }))} size={48} max={5} />
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`${splitWith && splitWith.length !== form.members.length ? `${splitWith.length} of ${form.members.length} people` : "Everyone"}. Change who's in`}
                  onPress={() => setPickingSplit((o) => !o)} hitSlop={space.s4} style={s.plus}>
                  <Plus size={22} color={color.obsidian} strokeWidth={2} />
                </Pressable>
              </View>
              {pickingSplit && (
                <>
                  <ParticipantPicker selected={splitWith ?? []} onChange={setSplitWith} amounts={method === "equal" ? amounts : undefined}
                    members={form.members.map((m) => ({ id: m.id, display_name: m.isMe ? `${m.name} (you)` : m.name, membership_type: m.guest ? "guest" : "registered", avatarUrl: m.uri }))} />
                  <TextButton label="Done" onPress={() => setPickingSplit(false)} />
                </>
              )}
            </View>

            <SegmentedControl fill={color.creamLift} accessibilityLabel="Split method" value={method} onChange={switchMethod} options={METHODS.map((m) => ({ value: m.key, label: m.label }))} />

            {summary && <SplitSummary flat {...summary} parts={splitPeople.map((m) => ({ id: m.id, name: m.isMe ? "You" : m.name, weight: weights[m.id] ?? 0 }))} />}

            {method === "equal" && !pickingSplit && shares && (
              <View>
                {splitPeople.map((m, i) => (
                  <View key={m.id} style={s.person}>
                    <Avatar name={m.name} uri={m.uri} guest={m.guest} tint={splitColors[i % splitColors.length]} size={40} />
                    <View style={s.who}>
                      <Text maxFontSizeMultiplier={1.4} numberOfLines={1} style={s.personName}>{m.isMe ? "You" : m.name}</Text>
                      {m.id === payerId && <Text maxFontSizeMultiplier={1.4} style={s.sub}>Paid the bill</Text>}
                    </View>
                    <Text maxFontSizeMultiplier={1.3} style={s.amountText}>{amounts?.[m.id]}</Text>
                  </View>
                ))}
              </View>
            )}
            {method === "custom" && (
              <Animated.View key="custom" entering={fade()}>
              <CustomAmounts people={cPeople}
                values={customText} onChange={(id, t) => setCustomText({ ...customText, [id]: t })}
                exponent={form.currency.exponent} symbol={symbol} remaining={customStatus} ok={customLeft === 0} />
              </Animated.View>
            )}
            {method === "percentage" && (
              <Animated.View key="percentage" entering={fade()}>
              <CustomAmounts noun="Percent" people={cPeople}
                values={percentText} onChange={(id, t) => setPercentText({ ...percentText, [id]: t })}
                exponent={2} symbol="%" remaining={percentStatus} ok={percentStatus === "Totals 100%"} />
              </Animated.View>
            )}
            {method === "shares" && (
              <Animated.View key="shares" entering={fade()}>
              <CustomAmounts noun="Shares" people={cPeople}
                values={sharesText} onChange={(id, t) => setSharesText({ ...sharesText, [id]: t })} hints={shareAmounts}
                exponent={0} symbol="×" remaining={shareTotal > 0 ? `${shareTotal} ${shareTotal === 1 ? "share" : "shares"} in total` : null} ok={shareTotal > 0} />
              </Animated.View>
            )}
            </Ticket>
            {formError && <Alert variant="negative">{formError}</Alert>}
          </>
        )}
      </ScrollView>
      {form && (
        <View style={[s.footer, { paddingBottom: bottom + space.s12 }]}>
          {/* Neutral until there is an amount and a name, then the one green action; pressing it early still explains what is missing. */}
          <Button label={busy ? "Saving…" : editing ? "Save changes" : "Add expense"} onPress={save} type={liveMinor && title.trim() ? "primary" : "secondaryNeutral"} size="large" />
        </View>
      )}
      <BottomSheet visible={pickingDate} onClose={() => setPickingDate(false)} title="Date">
        <Calendar value={date} onSelect={(iso) => { setDate(iso); setPickingDate(false); }} />
      </BottomSheet>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  scanRow: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", columnGap: space.s20 },
  screen: { flex: 1, backgroundColor: color.paper },
  content: { paddingHorizontal: space.s20, paddingTop: space.s20, paddingBottom: space.s24, gap: space.s20 },
  close: { width: 48, height: 48, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.buttonGrey, alignItems: "center", justifyContent: "center" },
  heading: { ...type.sheetTitle, color: color.obsidian },
  hero: { alignItems: "center", gap: space.s4, paddingTop: space.s8 },
  heroLabel: { ...type.fieldValue, color: color.charcoal },
  heroTitle: { ...type.label, alignSelf: "stretch", minHeight: 44, textAlign: "center", fontSize: 18, color: color.obsidian },
  paidBy: { flexDirection: "row", alignItems: "center", alignSelf: "center", gap: space.s8, minHeight: 48, paddingLeft: space.s8, paddingRight: space.s12, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.creamLift },
  paidText: { ...type.label, color: color.obsidian },
  withSection: { gap: space.s12 },
  cardTitle: { ...type.label, fontSize: 17, color: color.obsidian },
  withHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  count: { ...type.fieldMessage, color: color.charcoal },
  stack: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: space.s8, padding: space.s4, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.creamLift },
  stackPill: { paddingLeft: space.s4 },
  plus: { width: 56, height: 56, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.paper, alignItems: "center", justifyContent: "center" },
  person: { flexDirection: "row", alignItems: "center", gap: space.s12, minHeight: 64 },
  who: { flex: 1, gap: 2 },
  personName: { ...type.label, color: color.obsidian },
  sub: { ...type.fieldMessage, color: color.charcoal },
  amountText: { ...type.label, color: color.obsidian, fontVariant: ["tabular-nums"] },
  footer: { paddingHorizontal: space.s20, paddingTop: space.s12, borderTopWidth: 1, borderTopColor: color.borderNeutral, backgroundColor: color.paper },
  field: { gap: space.s8 },
  label: { ...type.label, color: color.charcoal },
  hint: { ...type.body, color: color.slate },
  inputError: { borderColor: color.alarmRed },
  error: { ...type.label, color: color.alarmRed },
  chipScroll: { flexGrow: 0, marginBottom: space.s8 },
  chips: { gap: space.s8 },
});
