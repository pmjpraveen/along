import { useEffect, useMemo } from "react";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { cachedSource } from "../imageSource";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";
import { Flag } from "./Flag";
import { countryName, PASSPORTS } from "../domain/countries";
import { initialsOf } from "../domain/initials";
import { MRZ_WIDTH, mrzLines, passportNumber } from "../domain/passportDetails";
import { longDate } from "../domain/trip";
import { color, font, signatureFont } from "../theme/tokens";

export type Holder = { name: string; country: string | null; avatarUrl: string | null; since: string };
const INK = "#2b2a28";

// A rosette of interwoven wavy circles around (cx, cy), the kind engraved on security paper.
const rosette = (cx: number, cy: number, r: number, wave: number, phase: number) =>
  Array.from({ length: 181 }, (_, k) => {
    const a = (k * Math.PI) / 90;
    const d = r + wave * Math.sin(12 * a + phase);
    return `${k ? "L" : "M"}${(cx + d * Math.cos(a)).toFixed(1)} ${(cy + d * Math.sin(a)).toFixed(1)}`;
  }).join("");

// The security paper every inner page is printed on, as in a real passport: a soft colour wash, fine wavy lines, a rosette with a globe at its
// heart and a line of microprint along two edges. `w` by `h` is the page laid out upright (spine along its top edge).
export function PageRings({ w, h }: { w: number; h: number }) {
  const { waves, flower } = useMemo(() => {
    const waves = Array.from({ length: Math.ceil(h / 9) }, (_, i) =>
      Array.from({ length: Math.ceil(w / 8) + 1 }, (_, k) => `${k ? "L" : "M"}${k * 8} ${(i * 9 + 4 * Math.sin((k * 8) / 22 + i * 0.6)).toFixed(1)}`).join(""));
    const cx = w * 0.5, cy = h * 0.5, R = Math.min(w, h) * 0.34;
    const flower = [1, 0.82, 0.64].map((f) => [0, 2.1, 4.2].map((p) => rosette(cx, cy, R * f, R * 0.09, p)).join("")).join("");
    return { waves, flower };
  }, [w, h]);
  const micro = "ALONG TRAVEL PASSPORT · ".repeat(Math.ceil(w / 60));
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="wash" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#e8b7a4" stopOpacity={0.28} />
          <Stop offset="0.5" stopColor="#f0dfa8" stopOpacity={0.12} />
          <Stop offset="1" stopColor="#9fc6c4" stopOpacity={0.28} />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill="url(#wash)" />
      <Path d={waves.filter((_, i) => i % 2 === 0).join("")} fill="none" stroke="#b0605a" strokeOpacity={0.13} strokeWidth={0.6} />
      <Path d={waves.filter((_, i) => i % 2 === 1).join("")} fill="none" stroke="#3f7f8c" strokeOpacity={0.13} strokeWidth={0.6} />
      <Path d={flower} fill="none" stroke="#7a5a8a" strokeOpacity={0.14} strokeWidth={0.6} />
      <G fill="none" stroke="#7a5a8a" strokeOpacity={0.16} strokeWidth={1} transform={`translate(${w * 0.5} ${h * 0.5})`}>
        <Circle r={26} />
        <Ellipse rx={11} ry={26} />
        <Line x1={-26} y1={0} x2={26} y2={0} />
        <Line x1={-22} y1={-13} x2={22} y2={-13} />
        <Line x1={-22} y1={13} x2={22} y2={13} />
      </G>
      {[7, h - 4].map((y) => <SvgText key={y} x={4} y={y} fontSize={4} fontFamily={font.semibold} fill="#6a5a3a" fillOpacity={0.4}>{micro}</SvgText>)}
    </Svg>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.field}>
      <Text maxFontSizeMultiplier={1.2} style={s.label}>{label}</Text>
      <Text maxFontSizeMultiplier={1.2} style={s.value}>{value}</Text>
    </View>
  );
}

// The data page, drawn upright in a landscape box (w wide, h tall) with the spine along its top edge: the holder's photo, the printed details, and the two machine-readable
// lines along the bottom (each character in its own fixed-width cell). It is read straight from the profile; the number is decorative.
export function PassportDetails({ holder, trips, w, h, spineBelow = false, onPhotoReady }: { holder?: Holder; trips: number; w: number; h: number; spineBelow?: boolean; onPhotoReady?: () => void }) {
  const name = holder?.name?.trim() || "Traveller";
  const passport = holder?.country ? PASSPORTS[holder.country] : undefined;
  const iso3 = passport?.iso3 ?? "XXX";
  const number = passportNumber(holder?.country ?? null, name, holder?.since ?? "");
  const issued = holder?.since ?? "";
  const lines = mrzLines({ iso3, name, number, issued });
  const nationality = holder?.country ? countryName(holder.country) : "-";
  const cell = (w - 36 - 8) / MRZ_WIDTH;
  // A page without a photo is ready at once; with one, only once it has loaded (the page is photographed for the curl).
  useEffect(() => { if (!holder?.avatarUrl) onPhotoReady?.(); }, [holder?.avatarUrl, onPhotoReady]);
  return (
    <View accessible accessibilityLabel={`Passport of ${name}. ${holder?.country ? `Nationality ${nationality}.` : "Nationality not chosen."} ${trips === 1 ? "1 trip" : `${trips} trips`}.`} style={[s.root, { width: w, height: h }, spineBelow ? s.spineBelow : null]}>
      <PageRings w={w} h={h} />
      <View style={s.head}>
        <Text maxFontSizeMultiplier={1.2} style={s.title}>PASSPORT</Text>
        {holder?.country ? <Flag code={holder.country} width={28} /> : null}
      </View>
      <View style={s.body}>
        <View style={s.photo}>
          {holder?.avatarUrl ? <Image accessibilityIgnoresInvertColors source={cachedSource(holder.avatarUrl)} cachePolicy="disk" style={s.photoImg} onLoadEnd={onPhotoReady} />
            : <Text maxFontSizeMultiplier={1.2} style={s.initials}>{initialsOf(name)}</Text>}
        </View>
        <View style={s.col}>
          <Field label="NAME" value={name.toUpperCase()} />
          <Field label="NATIONALITY" value={nationality.toUpperCase()} />
          <Field label="DATE OF ISSUE" value={issued ? longDate(issued).toUpperCase() : "-"} />
        </View>
        <View style={s.col}>
          <Field label="PASSPORT NO." value={number} />
          <Field label="COUNTRY CODE" value={iso3} />
          <Field label="TRIPS" value={String(trips)} />
        </View>
      </View>
      <View style={s.signature} accessibilityLabel={`Signature of ${name}`}>
        <Text maxFontSizeMultiplier={1.2} style={s.label}>SIGNATURE OF HOLDER</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={s.signed}>{name}</Text>
        <View style={s.line} />
      </View>
      <View style={s.grow} />
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.mrz}>
        {lines.map((line, i) => (
          <View key={i} style={s.mrzLine}>
            {[...line].map((c, j) => <Text key={j} style={[s.mrzCell, { width: cell }]}>{c}</Text>)}
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { paddingHorizontal: 18, paddingTop: 14 + 8, paddingBottom: 12 },
  spineBelow: { paddingTop: 16, paddingBottom: 14 + 14 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontFamily: font.semibold, fontSize: 12, letterSpacing: 3.5, color: color.slate },
  body: { flexDirection: "row", gap: 18, marginTop: 14 },
  photo: { width: 112, height: 142, borderRadius: 3, borderWidth: 1, borderColor: "rgba(60,40,10,0.25)", backgroundColor: "#e6e0d3", overflow: "hidden", alignItems: "center", justifyContent: "center" },
  photoImg: { width: 112, height: 142 },
  initials: { fontFamily: font.semibold, fontSize: 34, color: "#8a806c" },
  col: { flex: 1, gap: 16 },
  field: { gap: 1 },
  label: { fontFamily: font.semibold, fontSize: 9, letterSpacing: 1.2, color: color.slate },
  value: { fontFamily: font.semibold, fontSize: 14, letterSpacing: 0.2, color: INK },
  signature: { marginTop: 18, gap: 0 },
  signed: { fontFamily: signatureFont, fontSize: 34, lineHeight: 58, color: "#1d2a5c", marginLeft: 6, marginTop: -6 },   // the tall line keeps the script's loops from being cut off
  line: { height: 1, backgroundColor: "rgba(60,40,10,0.3)", marginTop: -12 },
  grow: { flex: 1 },
  mrz: { backgroundColor: "rgba(60,40,10,0.06)", borderRadius: 3, paddingVertical: 6, paddingHorizontal: 4, gap: 1, alignSelf: "flex-start" },
  mrzLine: { flexDirection: "row" },
  mrzCell: { textAlign: "center", fontFamily: font.semibold, fontSize: 10.5, lineHeight: 14, color: INK },
});
