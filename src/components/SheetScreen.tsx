import type { ReactNode } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { color, radius, space } from "../theme/tokens";
import { Scrim } from "./Scrim";

const android = Platform.OS === "android";

// iOS draws a modal screen as a sheet by itself. Android draws it full screen, under the status bar, so there the screen is see-through and
// SheetScreen draws the sheet: below the status bar, rounded at the top, over the usual scrim.
export const sheetOptions = android
  ? ({ presentation: "transparentModal", animation: "slide_from_bottom", contentStyle: { backgroundColor: "transparent" } } as const)
  : ({ presentation: "modal" } as const);

export function SheetScreen({ children }: { children: ReactNode }) {
  const { top } = useSafeAreaInsets();
  if (!android) return <>{children}</>;
  return (
    <View style={[s.screen, { paddingTop: top + space.s8 }]}>
      <Scrim />
      <View style={s.sheet}>{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  sheet: { flex: 1, overflow: "hidden", borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, backgroundColor: color.paper },
});
