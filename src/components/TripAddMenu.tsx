import { CalendarPlus, Compass, Plus, Receipt, UserPlus } from "../icons";
import { useRef } from "react";
import { create } from "zustand";
import { StyleSheet, View } from "react-native";
import { color, radius } from "../theme/tokens";
import { BottomSheet, SheetRows } from "./BottomSheet";
import { ListItem } from "./ListItem";

// Open state lives in a store so anything can open the sheet that the layout renders.
export const useAddMenu = create<{ open: boolean; set: (o: boolean) => void }>((set) => ({ open: false, set: (open) => set({ open }) }));


export type AddChoice = "item" | "places" | "guest" | "expense";

// The sheet behind the trip's "+" (the button is in TripTabBar). It lists a sheet with the things you add to a trip; choosing one closes the sheet first, then opens that form.
export function TripAddMenu({ onChoose, canAddExpense = true }: { onChoose: (c: AddChoice) => void; canAddExpense?: boolean }) {
  const open = useAddMenu((s) => s.open);
  const setOpen = useAddMenu((s) => s.set);
  // The chosen form opens from the sheet's own "fully closed" callback, so it appears the moment the sheet is gone with no fixed wait.
  const chosen = useRef<AddChoice | null>(null);
  const choose = (c: AddChoice) => { chosen.current = c; setOpen(false); };
  const closed = () => { const c = chosen.current; chosen.current = null; if (c) onChoose(c); };
  const icon = (I: typeof Plus) => <View style={s.icon}><I size={22} color={color.iconInk} strokeWidth={1.75} /></View>;
  return (
    <>
      <BottomSheet visible={open} onClose={() => setOpen(false)} onClosed={closed} title="Add to trip">
        <SheetRows>
        <ListItem title="Itinerary item" subtitle="Something your group will do" leading={icon(CalendarPlus)} trailing="chevron" onPress={() => choose("item")} />
        <ListItem title="Places to visit" subtitle="Ideas near your destination" leading={icon(Compass)} trailing="chevron" onPress={() => choose("places")} />
        <ListItem title="Guest" subtitle="A friend who isn't on along yet" leading={icon(UserPlus)} trailing="chevron" onPress={() => choose("guest")} />
        {canAddExpense && <ListItem title="Expense" subtitle="Who paid, and who shares it" leading={icon(Receipt)} trailing="chevron" onPress={() => choose("expense")} />}
        </SheetRows>
      </BottomSheet>
    </>
  );
}

const s = StyleSheet.create({
  icon: { width: 44, height: 44, borderRadius: radius.pill, borderCurve: "continuous", backgroundColor: color.softGrey, alignItems: "center", justifyContent: "center" },
});
