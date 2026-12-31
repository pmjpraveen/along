import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Pressable } from "./Pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LegalDoc } from "../domain/legal";
import { longDate } from "../domain/trip";
import { color, space, type, track, iconButtonFill } from "../theme/tokens";
import { HeaderButton } from "./PinnedBack";

// A plain reading page: back button, title, the date it was last updated, then headed paragraphs.
export function LegalPage({ doc }: { doc: LegalDoc }) {
  const { top, bottom } = useSafeAreaInsets();
  const router = useRouter();
  return (
    <ScrollView style={s.screen} contentInsetAdjustmentBehavior="never" contentContainerStyle={[s.content, { paddingTop: top + space.s16, paddingBottom: bottom + space.s24 }]}>
      <HeaderButton onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.15} style={s.heading}>{doc.title}</Text>
      <Text maxFontSizeMultiplier={1.4} style={s.updated}>Last updated {longDate(doc.updated)}</Text>
      <Text maxFontSizeMultiplier={1.4} style={s.body}>{doc.intro}</Text>
      {doc.sections.map((sec) => (
        <View key={sec.heading} style={s.section}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.h}>{sec.heading}</Text>
          {sec.body.map((p) => <Text key={p} maxFontSizeMultiplier={1.4} style={s.body}>{p}</Text>)}
        </View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  content: { paddingHorizontal: space.s20, gap: space.s16 },
  heading: { ...type.pageTitle, color: color.brandBlack },
  updated: { ...type.fieldMessage, color: color.charcoal },
  section: { gap: space.s8, marginTop: space.s8 },
  h: { ...type.sheetTitle, fontSize: 20, lineHeight: 26, letterSpacing: track(20), color: color.brandBlack },
  body: { ...type.fieldValue, color: color.charcoal },
});
