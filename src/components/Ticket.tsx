import { useState, type ReactNode } from "react";
import { Image, StyleSheet, View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { color, radius, space } from "../theme/tokens";

const TOOTH = 12;     // width of one point of the torn edge
const DEPTH = 7;

// A paper receipt: a white sheet with rounded top corners, a soft shadow, and a torn zig-zag bottom edge, sitting on the warm page.
export function Ticket({ children }: { children: ReactNode }) {
  const [w, setW] = useState(0);
  const n = Math.max(1, Math.round(w / TOOTH));
  const step = w / n;
  let zig = `M${w} 0`;
  for (let i = n; i >= 1; i--) zig += ` L${(i - 0.5) * step} ${DEPTH} L${(i - 1) * step} 0`;
  const d = `M0 0 L${w} 0 ${zig.slice(zig.indexOf("L"))}`;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={s.body}>
        {/* The paper: a faint grain with a few fibres, tiled, and a slight warm shade towards the bottom. It sits under the content and ignores touches. */}
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.paper}>
          <Image source={require("../../assets/images/paper-grain.png")} resizeMode="repeat" style={s.grain} />
        </View>
        {children}
      </View>
      {w > 0 && (
        <Svg accessibilityElementsHidden importantForAccessibility="no-hide-descendants" width={w} height={DEPTH + 4} style={s.edge}>
          <G y={3}><Path d={d} fill="rgba(60,40,10,0.12)" /></G>
          <Path d={d} fill={color.cream} />
          <Path d={zig} fill="none" stroke="rgba(110,84,50,0.3)" strokeWidth={1} strokeLinejoin="round" />
        </Svg>
      )}
    </View>
  );
}

// The dashed line across a receipt where it would be torn off.
export function Perforation() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.perf}>
      <View style={s.dash} />
    </View>
  );
}

const s = StyleSheet.create({
  body: { gap: space.s16, padding: space.s20, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, borderCurve: "continuous", backgroundColor: color.cream, boxShadow: "0 10px 20px -12px rgba(0,0,0,0.25)" },
  paper: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden", borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, borderCurve: "continuous", experimental_backgroundImage: "linear-gradient(rgba(255,255,255,0.3), rgba(150,110,50,0.025))" },
  grain: { width: "100%", height: "100%" },
  edge: { marginTop: -1 },
  perf: { height: 2, marginHorizontal: -space.s20, overflow: "hidden" },
  dash: { height: 4, borderWidth: 1.5, borderStyle: "dashed", borderColor: color.inputBorder, borderRadius: 2 },
});
