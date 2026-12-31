import { Alert } from "../../../src/components/Alert";
import { Skeleton } from "../../../src/components/Skeleton";
import { toast, toastError } from "../../../src/stores/toast";
import { SegmentedControl } from "../../../src/components/SegmentedControl";
import { Chip } from "../../../src/components/Chip";
import { haptic } from "../../../src/haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Camera, ChevronRight } from "../../../src/icons";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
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
import { FieldMessage } from "../../../src/components/TextField";
import { Button, TextButton } from "../../../src/components/Buttons";
import { CustomAmounts } from "../../../src/components/CustomAmounts";
import { ParticipantPicker } from "../../../src/components/ParticipantPicker";
import { PayerPicker } from "../../../src/components/PayerPicker";
import { AmountInput } from "../../../src/components/AmountInput";
import { formatMinor, parseMinor } from "../../../src/domain/money";
import { customError, customRemaining, customShares, formatPercent, percentError, shareSummary, sharesError, splitEqual, splitPercentage, splitShares } from "../../../src/domain/split";
import { short, toIso } from "../../../src/domain/trip";
import { expenseDayChoices } from "../../../src/domain/expenseDays";
import { BottomSheet, SheetRows } from "../../../src/components/BottomSheet";
import { ListItem } from "../../../src/components/ListItem";
import { Calendar } from "../../../src/components/Calendar";
import { color, radius, space, splitColors, type , shadow } from "../../../src/theme/tokens";
import { Grabber } from "../../../src/components/Grabber";
import { SheetScreen, SheetScrollView } from "../../../src/components/SheetScreen";
import { useKeyboardHeight } from "../../../src/hooks/useKeyboardHeight";

type Method = "equal" | "custom" | "percentage" | "shares";
const METHODS: { key: Method; label: string }[] = [
  { key: "equal", label: "Equally" }, { key: "custom", label: "Amounts" }, { key: "percentage", label: "Percent" }, { key: "shares", label: "Shares" },
];

// Add and edit share this screen: with an expenseId it loads that expense, and Save sends the version it opened.
// Default path: amount + title + Save. Payer is me, everyone shares equally, dated today; each of those is one row that opens only when it needs changing.
// The amount fields for Custom, Percentage and Shares fade in rather than appearing at once (opacity only; none with Reduce Motion).
const fade = () => (reduceMotionNow() ? undefined : FadeIn.duration(motion.fadeMs));

function Row({ label, value, detail, onPress, accessibilityLabel, expanded }: { label: string; value: string; detail?: string; onPress: () => void; accessibilityLabel: string; expanded?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={expanded === undefined ? undefined : { expanded }} onPress={() => { Keyboard.dismiss(); onPress(); }} style={s.row}>
      <Text maxFontSizeMultiplier={1.3} style={s.rowLabel}>{label}</Text>
      <View style={s.rowValueCol}>
        <Text maxFontSizeMultiplier={1.3} style={s.rowValue}>{value}</Text>
        {!!detail && <Text maxFontSizeMultiplier={1.3} style={s.rowDetail}>{detail}</Text>}
      </View>
      <View style={expanded ? s.turned : undefined}><ChevronRight size={20} color={color.iconInk} strokeWidth={2} /></View>
    </Pressable>
  );
}

export default function AddExpense() {
  const { id, expenseId } = useLocalSearchParams<{ id: string; expenseId?: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const kb = useKeyboardHeight();   // above the keyboard there is no home indicator to clear
  const router = useRouter();
  const key = useRef(`${Date.now()}-${Math.random().toString(36).slice(2)}`).current;
  const [form, setForm] = useState<FormData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [title, setTitle] = useState("");
  const [errors, setErrors] = useState<{ amount?: string; title?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);   // the split does not add up yet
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
  // Scan bill floats over the form, so it steps aside while the keyboard is up and would push it onto the rows.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === "ios";
    const shown = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", () => setTyping(true));
    const hidden = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setTyping(false));
    return () => { shown.remove(); hidden.remove(); };
  }, []);
  const canScan = !!form && !expenseId && !typing;
  const [scanning, setScanning] = useState(false);
  const [pickingBill, setPickingBill] = useState(false);
  // The camera or photo picker waits for the sheet to leave: iOS drops one presented over a closing sheet, and the button spins forever.
  const billSource = useRef<"camera" | "library" | null>(null);
  const pickBill = (source: "camera" | "library") => { billSource.current = source; setPickingBill(false); };
  const scanPicked = () => { const source = billSource.current; billSource.current = null; if (source) scan(source); };
  const scan = async (source: "camera" | "library") => {
    if (!form || scanning) return;
    setScanning(true);
    const r = await scanBill(form.currency.exponent, source);
    setScanning(false);
    if (!r) return;
    if (!r.ok) return toastError(r.message);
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
    setCheckError(null);
    if (!minor || Object.keys(e).length) return;
    // A split problem opens the split, so what is wrong is on screen.
    const splitProblem = (message: string) => { setPickingSplit(true); setCheckError(message); };
    if (!splitWith?.length) return splitProblem("Choose who's sharing this expense.");
    const custom = method === "custom" ? customShares(enteredMinor) : null;
    const customProblem = custom ? customError(minor, custom, form.currency.exponent, form.currency.code) : null;
    if (customProblem) return splitProblem(customProblem);
    const percentProblem = method === "percentage" ? percentError(enteredBp) : null;
    if (percentProblem) return splitProblem(percentProblem);
    const sharesProblem = method === "shares" ? sharesError(enteredShares) : null;
    if (sharesProblem) return splitProblem(sharesProblem);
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
  const count = splitPeople.length;
  const who = count === 0 ? "No one" : count === form?.members.length ? "Everyone" : `${count} ${count === 1 ? "person" : "people"}`;
  const methodLabel = METHODS.find((m) => m.key === method)!.label;
  const each = form && method === "equal" && shares ? shareSummary(shares, form.currency.exponent, form.currency.code) : null;
  const day = form?.trip ? expenseDayChoices(form.trip.start, form.trip.end, date).find((c) => c.date === date) : undefined;
  const dayText = day?.dayNumber ? `Day ${day.dayNumber}, ${short(date)}` : short(date);
  const payerName = payer?.isMe || !payer ? "You" : payer.name;
  return (
    // The offset is how far down the sheet starts, which the keyboard maths cannot see.
    <SheetScreen>
      <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={top}>
        <Grabber onClose={() => router.back()} />
        <View style={s.body}>
        <SheetScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content, canScan && s.underScan]}>
          <View style={s.header}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={s.heading}>{expenseId ? "Edit expense" : "Add expense"}</Text>
          </View>
          {loadError ? (
            <View style={s.field}>
              <Alert variant="negative" persist>{loadError}</Alert>
              <TextButton label="Retry" onPress={load} />
            </View>
          ) : !form ? (
            <Skeleton label="Loading" variant="expenseForm" />
          ) : (
            <>
              <View style={s.hero}>
                <AmountInput hero autoFocus={!expenseId} label="Amount" value={amount} onChange={setAmount} exponent={form.currency.exponent} symbol={symbol} invalid={!!errors.amount} />
                {errors.amount && <FieldMessage status="error">{errors.amount}</FieldMessage>}
                <TextInput accessibilityLabel="Title" placeholder="What was it for?" placeholderTextColor={color.slate} value={title} onChangeText={setTitle} autoCapitalize="sentences"
                  maxFontSizeMultiplier={1.3} style={s.heroTitle} />
                {errors.title && <FieldMessage status="error">{errors.title}</FieldMessage>}
              </View>
              {items.length > 0 && <BillItems collapsible items={items} exponent={form.currency.exponent} code={form.currency.code} onClear={() => setItems([])} />}
              <View style={s.rows}>
                <Row label="Paid by" value={payerName} accessibilityLabel={`${payerName} paid. Change who paid`} onPress={() => setPickingPayer(true)} />
                <View style={s.hair} />
                <Row label="Date" value={dayText} accessibilityLabel={`Date, ${dayText}. Change date`} onPress={() => setPickingDate(true)} />
                <View style={s.hair} />
                <Row label="Split" value={method === "equal" ? who : `${methodLabel}, ${who.toLowerCase()}`} detail={each ?? undefined} expanded={pickingSplit}
                  accessibilityLabel={`Split ${methodLabel.toLowerCase()} with ${who.toLowerCase()}. Change who's in`} onPress={() => setPickingSplit((o) => !o)} />
                {pickingSplit && (
                  <View style={s.split}>
                    <SegmentedControl accessibilityLabel="Split method" value={method} onChange={switchMethod} options={METHODS.map((m) => ({ value: m.key, label: m.label }))} />
                    {/* Who is in is chosen under Equally; the other methods list only those people, with their own field. */}
                    {method === "equal" && (
                      <ParticipantPicker selected={splitWith ?? []} onChange={setSplitWith} amounts={amounts}
                        members={form.members.map((m) => ({ id: m.id, display_name: m.isMe ? `${m.name} (you)` : m.name, membership_type: m.guest ? "guest" : "registered", avatarUrl: m.uri }))} />
                    )}
                    {method === "custom" && (
                      <Animated.View key="custom" entering={fade()}>
                        <CustomAmounts people={cPeople} values={customText} onChange={(id, t) => setCustomText({ ...customText, [id]: t })}
                          exponent={form.currency.exponent} symbol={symbol} remaining={customStatus} ok={customLeft === 0} />
                      </Animated.View>
                    )}
                    {method === "percentage" && (
                      <Animated.View key="percentage" entering={fade()}>
                        <CustomAmounts noun="Percent" people={cPeople} values={percentText} onChange={(id, t) => setPercentText({ ...percentText, [id]: t })}
                          exponent={2} symbol="%" remaining={percentStatus} ok={percentStatus === "Totals 100%"} />
                      </Animated.View>
                    )}
                    {method === "shares" && (
                      <Animated.View key="shares" entering={fade()}>
                        <CustomAmounts noun="Shares" people={cPeople} values={sharesText} onChange={(id, t) => setSharesText({ ...sharesText, [id]: t })} hints={shareAmounts}
                          exponent={0} symbol="×" remaining={shareTotal > 0 ? `${shareTotal} ${shareTotal === 1 ? "share" : "shares"} in total` : null} ok={shareTotal > 0} />
                      </Animated.View>
                    )}
                  </View>
                )}
              </View>
            </>
          )}
        </SheetScrollView>
        {canScan && (
          <View style={s.scan} pointerEvents="box-none">
            <Pressable accessibilityRole="button" accessibilityLabel="Scan bill" accessibilityState={{ busy: scanning, disabled: scanning }} disabled={scanning} onPress={() => setPickingBill(true)} style={s.scanPill}>
              {scanning ? <ActivityIndicator color={color.obsidian} /> : <Camera size={20} color={color.obsidian} />}
              <Text maxFontSizeMultiplier={1.3} style={s.scanLabel}>Scan bill</Text>
            </Pressable>
          </View>
        )}
        </View>
        {/* Just above the button's divider, so it is seen with the keyboard up. */}
        {form && checkError && (
          <View style={s.checkError}><Alert variant="negative" inline onClose={() => setCheckError(null)}>{checkError}</Alert></View>
        )}
        {formError && <Alert variant="negative" onClose={() => setFormError(null)}>{formError}</Alert>}
        {form && (
          <View style={[s.footer, { paddingBottom: (kb ? 0 : bottom) + space.s12 }]}>
            {/* Neutral until there is an amount and a name, then the one green action; pressing it early still explains what is missing. */}
            <Button label={busy ? "Saving…" : editing ? "Save changes" : "Add expense"} onPress={save} type="primary" size="large" />
          </View>
        )}
        <BottomSheet visible={pickingPayer} onClose={() => setPickingPayer(false)} title="Paid by">
          {form && <PayerPicker members={form.members} selected={payerId ?? ""} onChange={(id) => { setPayerId(id); setPickingPayer(false); }} />}
        </BottomSheet>
        <BottomSheet visible={pickingDate} onClose={() => setPickingDate(false)} title="Date">
          {form?.trip && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll} contentContainerStyle={s.chips} accessibilityRole="tablist" accessibilityLabel="Day">
              {expenseDayChoices(form.trip.start, form.trip.end, date).map((c) => (
                <Chip key={c.date} role="tab" label={c.dayNumber ? `${short(c.date)} - Day ${c.dayNumber}` : short(c.date)} accessibilityLabel={c.dayNumber ? `Day ${c.dayNumber}, ${short(c.date)}` : short(c.date)}
                  selected={c.date === date} onPress={() => { setDate(c.date); setPickingDate(false); }} />
              ))}
            </ScrollView>
          )}
          <Calendar value={date} onSelect={(iso) => { setDate(iso); setPickingDate(false); }} />
        </BottomSheet>
        <BottomSheet visible={pickingBill} onClose={() => setPickingBill(false)} onClosed={scanPicked} title="Scan bill">
          <SheetRows>
            <ListItem title="Take photo" trailing="chevron" onPress={() => pickBill("camera")} />
            <ListItem title="Choose image" trailing="chevron" onPress={() => pickBill("library")} />
          </SheetRows>
        </BottomSheet>
      </KeyboardAvoidingView>
    </SheetScreen>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  content: { paddingHorizontal: space.s20, paddingTop: space.s20, paddingBottom: space.s24, gap: space.s20 },
  body: { flex: 1 },
  scan: { position: "absolute", left: 0, right: 0, bottom: space.s12, alignItems: "center" },
  scanPill: { flexDirection: "row", alignItems: "center", gap: space.s8, minHeight: 56, paddingHorizontal: space.s24, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.paper, ...shadow.floating },
  scanLabel: { ...type.label, color: color.obsidian },
  underScan: { paddingBottom: 88 },   // the last row can scroll clear of the floating button
  header: { gap: space.s8 },
  heading: { marginTop: space.s16, ...type.pageTitle, color: color.obsidian },
  field: { gap: space.s8 },
  hero: { alignItems: "center", gap: space.s4 },
  heroTitle: { ...type.label, alignSelf: "stretch", minHeight: 48, textAlign: "center", fontSize: 18, color: color.obsidian },
  rows: { borderRadius: radius.card, borderCurve: "continuous", borderWidth: 1, borderColor: color.borderNeutral, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: space.s12, minHeight: 56, paddingHorizontal: space.s16, paddingVertical: space.s8 },
  rowLabel: { ...type.fieldValue, color: color.charcoal },
  rowValueCol: { flex: 1, alignItems: "flex-end" },
  rowValue: { ...type.label, color: color.obsidian, textAlign: "right" },
  rowDetail: { ...type.fieldMessage, color: color.charcoal, textAlign: "right", fontVariant: ["tabular-nums"] },
  turned: { transform: [{ rotate: "90deg" }] },
  hair: { height: 1, backgroundColor: color.borderNeutral, marginHorizontal: space.s16 },
  split: { gap: space.s12, paddingHorizontal: space.s16, paddingBottom: space.s16 },
  checkError: { paddingHorizontal: space.s20, paddingBottom: space.s12 },
  footer: { paddingHorizontal: space.s20, paddingTop: space.s12, borderTopWidth: 1, borderTopColor: color.borderNeutral, backgroundColor: color.paper },
  chipScroll: { flexGrow: 0, marginBottom: space.s12 },
  chips: { gap: space.s8 },
});
