import { CalendarPlus, ClipboardPaste, Compass, Plus, Receipt, UserPlus } from "../icons";
import { useRef } from "react";
import { create } from "zustand";
import { Platform, StyleSheet, View } from "react-native";
import { Pressable } from "./Pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color, radius } from "../theme/tokens";
import { BottomSheet, SheetRows } from "./BottomSheet";
import { glossFill } from "./Buttons";
import { ListItem } from "./ListItem";

// Open state lives in a store so anything can open the sheet that the layout renders.
export const useAddMenu = create<{ open: boolean; set: (o: boolean) => void }>((set) => ({ open: false, set: (open) => set({ open }) }));

// Import plans needs its server side live (function, migration 0057, OpenRouter and YouTube keys). Set to false to hide the row.
const SHOW_IMPORT = false;

export type AddChoice = "item" | "places" | "import" | "guest" | "expense";

// The one "+" for a trip: a round floating button above the tab bar, on iOS and Android. It opens a sheet with the things you add to a trip; choosing one closes the sheet first, then opens that form.
export function TripAddMenu({ onChoose, canAddExpense = true }: { onChoose: (c: AddChoice) => void; canAddExpense?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  const open = useAddMenu((s) => s.open);
  const setOpen = useAddMenu((s) => s.set);
  // The chosen form opens from the sheet's own "fully closed" callback, so it appears the moment the sheet is gone with no fixed wait.
  const chosen = useRef<AddChoice | null>(null);
  const choose = (c: AddChoice) => { chosen.current = c; setOpen(false); };
  const closed = () => { const c = chosen.current; chosen.current = null; if (c) onChoose(c); };
  const icon = (I: typeof Plus) => <View style={s.icon}><I size={22} color={color.iconInk} strokeWidth={1.75} /></View>;
  return (
    <>
      {/* iOS: level with the floating bar, to its right */}
      <Pressable accessibilityRole="button" accessibilityLabel="Add to trip" onPress={() => setOpen(true)} style={({ pressed }) => [s.plus, Platform.OS === "ios" ? { bottom: bottom - 7, right: 12, width: 48, height: 48 } : { bottom: bottom + 84 }, pressed && s.pressed]}>
        <Plus size={22} color={color.paper} strokeWidth={2.5} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)} onClosed={closed} title="Add to trip">
        <SheetRows>
        <ListItem title="Itinerary item" subtitle="Something your group will do" leading={icon(CalendarPlus)} trailing="chevron" onPress={() => choose("item")} />
        <ListItem title="Places to visit" subtitle="Ideas near your destination" leading={icon(Compass)} trailing="chevron" onPress={() => choose("places")} />
        {SHOW_IMPORT && <ListItem title="Import plans" subtitle="Paste an itinerary from anywhere" leading={icon(ClipboardPaste)} trailing="chevron" onPress={() => choose("import")} />}
        <ListItem title="Guest" subtitle="A friend who isn't on along yet" leading={icon(UserPlus)} trailing="chevron" onPress={() => choose("guest")} />
        {canAddExpense && <ListItem title="Expense" subtitle="Who paid, and who shares it" leading={icon(Receipt)} trailing="chevron" onPress={() => choose("expense")} />}
        </SheetRows>
      </BottomSheet>
    </>
  );
}

const s = StyleSheet.create({
  plus: { position: "absolute", right: 20, width: 56, height: 56, borderRadius: radius.pill, borderCurve: "continuous", ...glossFill, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.8 },
  icon: { width: 44, height: 44, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.softGrey, alignItems: "center", justifyContent: "center" },
});
