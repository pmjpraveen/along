import { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { palette } from "../theme/tokens";

const OPACITY = 0.18;

// Wavy circles spreading from the card's top right corner. Only the quarter that falls on the card is drawn.
const RINGS = Array.from({ length: 16 }, (_, i) => {
  const r = 30 + i * 25;
  const waves = Math.round(r / 7);                              // about the same 44pt wavelength on every ring
  const points = Array.from({ length: 181 }, (_, step) => {
    const angle = Math.PI / 2 + (step / 180) * (Math.PI / 2);
    const wobbled = r + Math.sin(angle * waves) * 4;
    return `${(343 + Math.cos(angle) * wobbled).toFixed(1)} ${(Math.sin(angle) * wobbled).toFixed(1)}`;
  });
  return `M${points.join(" L")}`;
});

// Decoration only: the parent clips it. The rings and `children` (the wordmark) are drawn solid and faded together as one layer, so
// where they cross is the same shade as everywhere else; fading each on its own would add up to a brighter spot.
export function CardPattern({ children }: { children?: ReactNode }) {
  return (
    <View style={[StyleSheet.absoluteFill, { opacity: OPACITY }]} needsOffscreenAlphaCompositing pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 343 216" preserveAspectRatio="xMidYMid slice">
        {RINGS.map((d) => <Path key={d} d={d} stroke={palette.blue[300]} strokeWidth={1.5} fill="none" />)}
      </Svg>
      {children}
    </View>
  );
}
