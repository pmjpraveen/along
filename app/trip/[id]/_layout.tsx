import { Stack } from "expo-router";
import { sheetOptions } from "../../../src/components/SheetScreen";

// One trip: the tab group (Trip, Itinerary, Activity, Expenses) plus everything you open from it. Forms rise as modals.
export default function TripLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="memories" />
      <Stack.Screen name="balances" />
      <Stack.Screen name="expense" />
      <Stack.Screen name="expense-list" />
      <Stack.Screen name="complete" />
      <Stack.Screen name="summary" />
      <Stack.Screen name="recap" />
      <Stack.Screen name="add-guest" options={sheetOptions} />
      <Stack.Screen name="add-item" options={sheetOptions} />
      <Stack.Screen name="places" options={sheetOptions} />
      <Stack.Screen name="add-expense" options={sheetOptions} />
      {/* The payment screen is only the app's own bottom sheet, over the page that opened it. */}
      <Stack.Screen name="settle" options={{ presentation: "transparentModal", animation: "none", contentStyle: { backgroundColor: "transparent" } }} />
    </Stack>
  );
}
