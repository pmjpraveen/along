import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { Appearance, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { useCallback, useEffect, useState } from "react";
import { AnimatedSplash } from "../src/components/AnimatedSplash";
import { OfflineBanner } from "../src/components/OfflineBanner";
import { Toast } from "../src/components/Toast";
import { StatusBarScrim } from "../src/components/StatusBarScrim";
import { sheetOptions } from "../src/components/SheetScreen";
import { startConnectivity } from "../src/offline/connectivity";
import { startSync } from "../src/offline/sync";
import { countOpenAndMaybeAsk } from "../src/review";
import { initSession, useSession } from "../src/stores/session";
import { useProfile } from "../src/stores/profile";

// The router shows this for any screen that throws while drawing.
export { AppError as ErrorBoundary } from "../src/components/AppError";

// The app is designed in light only. This overrides the phone's dark mode for everything native too (the bottom tab bar, the Android navigation
// bar, date pickers, alerts), and app.json's userInterfaceStyle sets the same for the installed build.
Appearance.setColorScheme("light");

SplashScreen.preventAutoHideAsync();
initSession();
startConnectivity();

export default function Layout() {
  const status = useSession((s) => s.status);
  const [fontsLoaded, fontError] = useFonts({
    "Manrope-Bold": require("@expo-google-fonts/manrope/700Bold/Manrope_700Bold.ttf"),
    "Manrope-SemiBold": require("@expo-google-fonts/manrope/600SemiBold/Manrope_600SemiBold.ttf"),
    "Manrope-Regular": require("@expo-google-fonts/manrope/400Regular/Manrope_400Regular.ttf"),
    "Manrope-Medium": require("@expo-google-fonts/manrope/500Medium/Manrope_500Medium.ttf"),
    Caveat_700Bold: require("@expo-google-fonts/caveat/700Bold/Caveat_700Bold.ttf"),   // the recap postcard's handwriting
    MrsSaintDelafield: require("@expo-google-fonts/mrs-saint-delafield/400Regular/MrsSaintDelafield_400Regular.ttf"),   // the passport's handwritten signature (the one place text is not Manrope)
  });
  const ready = status !== "loading" && (fontsLoaded || !!fontError);
  const [splashDone, setSplashDone] = useState(false);
  const hideNative = useCallback(() => { SplashScreen.hideAsync(); }, []);   // the animated splash's first frame is identical, so swap at once
  const endSplash = useCallback(() => setSplashDone(true), []);
  // The offline queue only runs while signed in, so a queued expense is never sent (or rejected) without a session.
  useEffect(() => { if (status === "in") startSync(); else if (status === "out") useProfile.getState().set(null); }, [status]);

  // Once the person is in and the opening animation is over, count this open; from the 3rd the phone's rating sheet appears a moment later.
  useEffect(() => {
    if (status !== "in" || !splashDone) return;
    const t = setTimeout(() => { countOpenAndMaybeAsk(); }, 4000);
    return () => clearTimeout(t);
  }, [status, splashDone]);

  return (
    <View style={{ flex: 1 }}>
      {/* Order matters: the first available screen is where the app starts, so the invite link screen must not come first. */}
      {ready && <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={status === "in"}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
          <Stack.Screen name="profile" />
          <Stack.Screen name="history" />
          <Stack.Screen name="passport" />
          <Stack.Screen name="privacy" />
          <Stack.Screen name="terms" />
          <Stack.Screen name="trip/[id]" />
          {/* Forms rise from the bottom and dismiss back down (swipe or back), the same path in and out. */}
          <Stack.Screen name="create-trip" options={sheetOptions} />
        </Stack.Protected>
        <Stack.Protected guard={status === "out"}>
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-in-email" />
        </Stack.Protected>
        <Stack.Screen name="join/[token]" />
      </Stack>}
      <StatusBarScrim />
      <OfflineBanner />
      <Toast />
      {!splashDone && <AnimatedSplash ready={ready} onShown={hideNative} onDone={endSplash} />}
    </View>
  );
}
