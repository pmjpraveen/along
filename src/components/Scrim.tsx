import { BlurView } from "expo-blur";
import { StyleSheet, View } from "react-native";

import { useReduceTransparency } from "../hooks/useReduceTransparency";
import { color } from "../theme/tokens";

// What sits behind every sheet and dialog: the screen blurred a little and dimmed. With Reduce Transparency on it is only dimmed.
// Ignores touches, so the caller's "tap outside to close" target lies over it.
export function Scrim() {
  const solid = useReduceTransparency();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color.scrim }]}>
      {solid ? null : <BlurView intensity={30} tint="default" style={StyleSheet.absoluteFill} />}
    </View>
  );
}
