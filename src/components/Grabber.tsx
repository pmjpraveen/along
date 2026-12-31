import { StyleSheet, View } from "react-native";

import { color, radius, space } from "../theme/tokens";
import { Pressable } from "./Pressable";

// The short bar at the top of every sheet, saying it can be pulled down. It is also the sheet's close button, so there is a way out without
// a swipe (a screen reader, or Android's slide-up screens, which cannot be dragged). It floats over the top edge, so it moves nothing below it.
export function Grabber({ onClose }: { onClose: () => void }) {
  return (
    <View pointerEvents="box-none" style={s.wrap}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={s.target}>
        <View style={s.bar} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "center", zIndex: 1 },
  target: { width: 96, height: 44, paddingTop: space.s8, alignItems: "center" },
  bar: { width: 48, height: 5, borderRadius: radius.pill, backgroundColor: color.softGreyDeep },
});
