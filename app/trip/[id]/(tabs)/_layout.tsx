import { Tabs, useGlobalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { loadExpenseAccess } from "../../../../src/api/expenses";
import { AddChoice, TripAddMenu } from "../../../../src/components/TripAddMenu";
import { TripTabBar } from "../../../../src/components/TripTabBar";
import { color } from "../../../../src/theme/tokens";

// The trip's three pages with our own bottom bar (TripTabBar): the tabs and the round "+" for everything you add, in one aligned row.
export default function TripTabs() {
  const { id } = useGlobalSearchParams<{ id: string }>();
  const router = useRouter();
  const [canAddExpense, setCanAddExpense] = useState(true);
  useEffect(() => { loadExpenseAccess(id).then(setCanAddExpense); }, [id]);
  const choose = (c: AddChoice) =>
    router.push({ pathname: c === "item" ? "/trip/[id]/add-item" : c === "places" ? "/trip/[id]/places" : c === "import" ? "/trip/[id]/import" : c === "guest" ? "/trip/[id]/add-guest" : "/trip/[id]/add-expense", params: { id } });
  return (
    <View style={{ flex: 1 }}>
      <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.paper } }} tabBar={(p) => <TripTabBar {...p} />}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="expenses" />
        <Tabs.Screen name="activity" />
      </Tabs>
      <TripAddMenu onChoose={choose} canAddExpense={canAddExpense} />
    </View>
  );
}
