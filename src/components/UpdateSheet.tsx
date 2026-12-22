import { Image } from "expo-image";
import { useState } from "react";
import { Linking, Modal, StyleSheet, Text, View } from "react-native";
import { haptic } from "../haptics";
import { X } from "../icons";
import { color, radius, space, type } from "../theme/tokens";
import { Button } from "./Buttons";
import { Pressable } from "./Pressable";

// "Update required": a card that slides up over Home while this install is behind the store. The purple along tile on top, a short line, and one
// Download update button that opens this platform's store page. The cross (or tapping outside) puts it away until the app is opened again.
export function UpdateSheet({ storeUrl }: { storeUrl: string }) {
  const [open, setOpen] = useState(true);
  const close = () => setOpen(false);
  return (
    <Modal transparent visible={open} animationType="slide" onRequestClose={close} accessibilityViewIsModal>
      <View style={s.root}>
        <Pressable accessibilityRole="button" accessibilityLabel="Not now" onPress={close} style={s.scrim} />
        <View style={s.card}>
          <View style={s.hero}>
            <Image accessibilityIgnoresInvertColors source={require("../../assets/images/update-hero.jpg")} contentFit="cover" style={s.image} />
            <Pressable accessibilityRole="button" accessibilityLabel="Not now" onPress={close} hitSlop={space.s8} style={s.back}>
              <X size={20} color={color.paper} strokeWidth={2} />
            </Pressable>
          </View>
          <View accessibilityRole="alert" style={s.text}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={s.title}>Update required</Text>
            <Text maxFontSizeMultiplier={1.4} style={s.body}>We have fixed some bugs in our most recent update. Please update to the latest version of the app.</Text>
          </View>
          <View style={s.action}>
            <Button label="Download update" onPress={() => { haptic.tap(); Linking.openURL(storeUrl); }} accessibilityHint="Opens the store" />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  scrim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color.scrim },
  card: { marginHorizontal: space.s8, marginBottom: space.s8, overflow: "hidden", borderRadius: 56, borderCurve: "continuous", backgroundColor: color.paper },
  hero: { aspectRatio: 2, backgroundColor: color.obsidian },
  image: { width: "100%", height: "100%" },
  back: { position: "absolute", top: space.s16, right: space.s16, width: 48, height: 48, borderRadius: radius.pill, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: color.glass },
  text: { gap: space.s8, paddingHorizontal: space.s20, paddingTop: space.s16 },
  title: { ...type.label, fontSize: 22, lineHeight: 28, color: color.obsidian },
  body: { ...type.fieldValue, color: color.obsidian },
  action: { padding: space.s16 + 2 },   // the button's 2px outer ring sits outside its box, so 16 to the ring
});
