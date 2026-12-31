import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { TriangleAlert } from "../icons";
import { color } from "../theme/tokens";
import { EmptyState } from "./EmptyState";

// The last resort when a screen throws while drawing: plain words and a way back, in place of the app closing. The router gives it the error and
// `retry`. It renders in place of the root layout, so it needs nothing that layout sets up.
export function AppError({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  // A throw during start-up would otherwise leave the native splash covering this screen.
  useEffect(() => { SplashScreen.hideAsync(); console.error(error); }, [error]);
  return (
    <View style={s.screen} accessibilityRole="alert">
      <EmptyState icon={TriangleAlert} title="Something broke" body="along could not show this screen. What you have saved is safe." actions={[{ label: "Try again", onPress: () => { retry(); } }]} />
    </View>
  );
}

const s = StyleSheet.create({ screen: { flex: 1, justifyContent: "center", backgroundColor: color.paper } });
