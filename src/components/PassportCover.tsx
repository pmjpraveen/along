import { makeImageFromView, SkImage } from "@shopify/react-native-skia";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import { font } from "../theme/tokens";
import { LOGO_W_UNITS, LogoPaths } from "./AlongLogo";
import { FoilGrain, LeatherTexture } from "./LeatherTexture";

type Props = { w: number; h: number; base: string; country?: string };

// The wreath's leaves: angles from the globe's middle (0 = right, 90 = down), up the left side and mirrored on the right.
const LEAVES = [112, 134, 156, 178, 200, 222].flatMap((a) => [{ a, tip: 62 }, { a: 180 - a, tip: -62 }]);

// The front of the passport, laid out as a real one: the holder's country across the top, an emblem in the middle, the word PASSPORT and the
// chip mark at the foot, all in gold foil on pebbled leather. The emblem is along's own (a globe in a wreath), never a state's.
export function PassportCover({ w: width, h: height, base, country }: Props) {
  // Drawn on a 340-wide sheet and scaled to fit, so the same cover works at any size.
  const w = 340;
  const h = (height * 340) / width;
  const cx = w / 2 + 4;   // the face is the cover less the spine, so its middle sits a little right of the cover's middle
  const gy = h * 0.43;      // the emblem
  const name = country?.toUpperCase() ?? "";
  // A long name is set smaller so it stays on one line.
  const nameSize = Math.min(30, Math.floor(280 / Math.max(1, name.length * 0.78)));
  const foil = (id: string) => (
    <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <Stop offset="0" stopColor="#f6e3a6" />
      <Stop offset="0.45" stopColor="#d3ae55" />
      <Stop offset="0.7" stopColor="#efd48a" />
      <Stop offset="1" stopColor="#b9923f" />
    </LinearGradient>
  );
  // A pressed (embossed) mark is drawn twice: a dark copy a hair down and right, then the foil on top.
  const emblem = (ink: string, dx = 0, dy = 0) => (
    <G transform={`translate(${cx + dx} ${gy + dy})`}>
      <G fill="none" stroke={ink} strokeWidth={1.8}>
        <Circle r={38} />
        <Ellipse rx={15} ry={38} />
        <Ellipse rx={28} ry={38} />
        <Line x1={-38} y1={0} x2={38} y2={0} />
        <Line x1={-33} y1={-19} x2={33} y2={-19} />
        <Line x1={-33} y1={19} x2={33} y2={19} />
      </G>
      {LEAVES.map((l) => <Ellipse key={l.a} rx={9} ry={3.6} fill={ink} transform={`rotate(${l.a}) translate(56 0) rotate(${l.tip})`} />)}
    </G>
  );
  // The mark real passports carry to say they hold a chip.
  const chip = (ink: string, dx = 0, dy = 0) => (
    <G transform={`translate(${cx + dx} ${h * 0.91 + dy})`} fill="none" stroke={ink} strokeWidth={2}>
      <Rect x={-18} y={-11} width={36} height={22} rx={2} />
      <Line x1={-18} y1={0} x2={-7} y2={0} />
      <Line x1={7} y1={0} x2={18} y2={0} />
      <Circle r={7} />
    </G>
  );
  const logoW = 96;   // the letters are the middle 60%; the rest is the line running in and out
  const marks = (fill: string, dx = 0, dy = 0) => (
    <>
      <SvgText x={cx + dx} y={h * 0.16 + dy} fontSize={nameSize} fontFamily={font.semibold} letterSpacing={3} textAnchor="middle" fill={fill}>{name}</SvgText>
      {emblem(fill, dx, dy)}
      <SvgText x={cx + dx} y={h * 0.7 + dy} fontSize={28} fontFamily={font.semibold} letterSpacing={6} textAnchor="middle" fill={fill}>PASSPORT</SvgText>
      <G transform={`translate(${cx - logoW / 2 + dx} ${h * 0.77 + dy}) scale(${logoW / LOGO_W_UNITS})`}><LogoPaths fill={fill} /></G>
      {chip(fill, dx, dy)}
    </>
  );
  // A picture of the foil shapes alone, taken from a hidden copy, so the grain shader knows where the foil is.
  const maskRef = useRef<View>(null);
  const [mask, setMask] = useState<SkImage | null>(null);
  useEffect(() => {
    let live = true;
    const id = setTimeout(async () => {
      const img = maskRef.current ? await makeImageFromView(maskRef).catch(() => null) : null;
      if (live && img) setMask(img);
    }, 60);
    return () => { live = false; clearTimeout(id); };
  }, [width, height, name]);
  return (
    <View style={{ width, height }}>
    <LeatherTexture w={width} h={height} base={base} />
    <Svg width={width} height={height} viewBox={`0 0 ${w} ${h}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <RadialGradient id="worn" cx="50%" cy="44%" r="75%">
          <Stop offset="0.55" stopColor="#000" stopOpacity={0} />
          <Stop offset="1" stopColor="#000" stopOpacity={0.3} />
        </RadialGradient>
        <LinearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#fff" stopOpacity={0} />
          <Stop offset="0.5" stopColor="#fff" stopOpacity={0.07} />
          <Stop offset="1" stopColor="#fff" stopOpacity={0} />
        </LinearGradient>
        {foil("foil")}
      </Defs>
      <Rect width={w} height={h} fill="url(#sheen)" />
      <Rect width={w} height={h} fill="url(#worn)" />
      {/* the spine: a darker band where the cover folds */}
      <Rect width={14} height={h} fill="#000" opacity={0.22} />
      <Rect x={14} width={1.5} height={h} fill="#000" opacity={0.25} />
      {marks("#000", 1, 1.6)}
      {marks("url(#foil)")}
    </Svg>
    {mask && <FoilGrain w={width} h={height} mask={mask} />}
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, opacity: 0 }}>
      <View ref={maskRef} collapsable={false} style={{ width, height }}>
        <Svg width={width} height={height} viewBox={`0 0 ${w} ${h}`}>
          {marks("#000")}
        </Svg>
      </View>
    </View>
    </View>
  );
}
