import { StyleSheet, View } from "react-native";

import { color, radius, space } from "../theme/tokens";

// The short bar at the top of every sheet, saying it can be pulled down. It floats over the top edge, so it moves nothing below it.
export function Grabber() {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.wrap}>
      <View style={s.bar} />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: "absolute", top: space.s8, left: 0, right: 0, alignItems: "center", zIndex: 1 },
  bar: { width: 48, height: 5, borderRadius: radius.pill, backgroundColor: color.softGreyDeep },
});
