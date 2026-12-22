import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Currency, listCurrencies, loadMyProfile, setMyCountry, setMyCurrency, setMyName } from "../src/api/profile";
import { Alert } from "../src/components/Alert";
import { Pressable } from "../src/components/Pressable";
import { ChevronLeft } from "../src/icons";
import { PrimaryButton } from "../src/components/Buttons";
import { CountryWheel } from "../src/components/CountryWheel";
import { Flag } from "../src/components/Flag";
import { TextField } from "../src/components/TextField";
import { COUNTRIES, countryName, currencyOf, defaultCountry } from "../src/domain/countries";
import { currencySymbol } from "../src/domain/money";
import { useProfile } from "../src/stores/profile";
import { color, font, radius, shadow, space, type } from "../src/theme/tokens";

// First sign-in: ask for the name and the country, nothing else. Both can be changed later in Profile. The country also sets the
// currency new trips start with. Leaving this screen needs a saved country, so it is never asked twice.
export default function Onboarding() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const me = useProfile((s) => s.me);
  const setMe = useProfile((s) => s.set);
  const [step, setStep] = useState<"name" | "country">("name");
  const [name, setName] = useState(me?.name && !me.name.includes("@") ? me.name : "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [country, setCountry] = useState(() => defaultCountry(Intl.DateTimeFormat().resolvedOptions().locale));
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { listCurrencies().then(setCurrencies); }, []);
  const code = currencyOf(country);
  const currencyName = currencies.find((c) => c.code === code)?.name ?? code;

  const next = () => {
    if (!name.trim()) { setNameError("Enter the name your friends know you by."); return; }
    if (name.trim().length > 60) { setNameError("Keep it to 60 characters or fewer."); return; }
    setStep("country");
  };
  const finish = async () => {
    setBusy(true); setError(null);
    const n = await setMyName(name.trim());
    const c = n.ok ? await setMyCountry(country) : n;
    if (c.ok && code) await setMyCurrency(code);   // best effort: the currency can still be chosen in Profile
    if (!c.ok) { setBusy(false); setError(c.message); return; }
    const p = await loadMyProfile();
    setMe(p ?? ((cur) => (cur ? { ...cur, name: name.trim(), country, currency: code } : cur)));
    router.replace("/");
  };

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[s.content, { paddingTop: top + space.s32 }]}>
        {step === "name" ? (
          <>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={s.heading}>Welcome to along</Text>
            <Text maxFontSizeMultiplier={1.4} style={s.body}>What should your friends call you?</Text>
            <TextField label="Your name" placeholder="Asha Rao" value={name} onChangeText={(v) => { setName(v); setNameError(null); }} status={nameError ? "error" : undefined} message={nameError ?? undefined} autoCapitalize="words" autoCorrect={false} textContentType="name" autoFocus returnKeyType="next" onSubmitEditing={next} />
          </>
        ) : (
          <>
            <View style={s.bar}>
              <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => setStep("name")} style={s.back}><ChevronLeft size={22} color={color.brandBlack} /></Pressable>
              <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={s.barTitle}>Select country</Text>
              <View style={s.backSpace} />
            </View>
            <CountryWheel value={country} onChange={setCountry} rows={height >= 760 ? 7 : 5} />
            {code && (
              <View accessible accessibilityLabel={`Currency: ${currencyName}, ${code}`} style={s.chip}>
                <Flag code={country} width={36} />
                <View style={s.chipText}>
                  <Text maxFontSizeMultiplier={1.2} style={s.chipName}>{currencyName}</Text>
                  <Text maxFontSizeMultiplier={1.2} style={s.chipCode}>Currency · {code}</Text>
                </View>
                <View style={s.chipRule} />
                <Text maxFontSizeMultiplier={1.2} style={s.chipSymbol}>{currencySymbol(code).trim()}</Text>
              </View>
            )}
            {error && <Alert variant="negative">{error}</Alert>}
          </>
        )}
      </View>
      <View style={[s.footer, { paddingBottom: bottom + space.s12 }]}>
        {step === "name"
          ? <PrimaryButton label="Continue" onPress={next} />
          : <PrimaryButton label={busy ? "Saving…" : `Continue as ${countryName(country)}`} onPress={finish} disabled={busy} />}
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  content: { flex: 1, paddingHorizontal: space.s20, gap: space.s16 },
  footer: { paddingHorizontal: space.s20, paddingTop: space.s12, borderTopWidth: 1, borderTopColor: color.borderNeutral, backgroundColor: color.paper },
  heading: { ...type.pageTitle, color: color.brandBlack },
  body: { ...type.fieldValue, color: color.charcoal },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.neutralWash, alignItems: "center", justifyContent: "center" },
  backSpace: { width: 44, height: 44 },
  barTitle: { fontFamily: font.semibold, fontSize: 17, lineHeight: 24, color: color.brandBlack },
  chip: { alignSelf: "center", marginTop: "auto", marginBottom: 72, flexDirection: "row", alignItems: "center", gap: space.s12, minHeight: 56, paddingHorizontal: space.s16, borderRadius: radius.pill, backgroundColor: color.paper, ...shadow.itemLight },
  chipRule: { width: 1, height: 24, backgroundColor: color.borderNeutral },
  chipText: { gap: 0 },
  chipName: { fontFamily: font.semibold, fontSize: 14, lineHeight: 20, color: color.brandBlack },
  chipCode: { fontFamily: font.medium, fontSize: 12, lineHeight: 16, color: color.charcoal },
  chipSymbol: { fontFamily: font.semibold, fontSize: 18, color: color.brandBlack },
});
