import { useCallback, useRef, useState } from "react";
import { FlatList, NativeScrollEvent, NativeSyntheticEvent, StyleSheet, Text, View } from "react-native";
import { COUNTRIES } from "../domain/countries";
import { ArrowRight } from "../icons";
import { color, font, space, track } from "../theme/tokens";
import { Flag } from "./Flag";
import { Pressable } from "./Pressable";
import { ProgressiveBlur } from "./ProgressiveBlur";

const ITEM = 72;
const SIZE = [40, 32, 26, 22];     // type size by distance from the middle row; the flag grows with it
const FADE = [1, 0.6, 0.45, 0.3];

// A vertical wheel of countries: the row in the middle is the chosen one (big, black, with an arrow); rows above and below fade away.
// It snaps to a row when released. Tapping a row brings it to the middle, so it also works without scrolling.
export function CountryWheel({ value, onChange, rows = 7 }: { value: string; onChange: (code: string) => void; rows?: number }) {
  const start = Math.max(0, COUNTRIES.findIndex((c) => c.code === value));
  const [index, setIndex] = useState(start);
  const list = useRef<FlatList>(null);
  const settle = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.min(COUNTRIES.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / ITEM)));
    setIndex(i);
    onChange(COUNTRIES[i].code);
  }, [onChange]);
  const live = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.min(COUNTRIES.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / ITEM)));
    setIndex((p) => (p === i ? p : i));
  }, []);
  const SHOWN = rows;
  return (
    <View style={{ height: ITEM * SHOWN, marginHorizontal: -space.s20 }}>
      <FlatList
        ref={list}
        data={COUNTRIES}
        keyExtractor={(c) => c.code}
        getItemLayout={(_, i) => ({ length: ITEM, offset: ITEM * i, index: i })}
        initialScrollIndex={start}
        snapToInterval={ITEM}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={live}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={settle}
        extraData={index}
        windowSize={7}
        contentContainerStyle={{ paddingVertical: ITEM * Math.floor(SHOWN / 2), paddingHorizontal: space.s20 }}
        renderItem={({ item, index: i }) => {
          const d = Math.min(3, Math.abs(i - index));
          const on = i === index;
          return (
            <Pressable accessibilityRole="button" accessibilityLabel={item.name} accessibilityState={{ selected: on }} onPress={() => { list.current?.scrollToIndex({ index: i, animated: true }); setIndex(i); onChange(item.code); }} style={[s.row, { opacity: FADE[d] }]}>
              <View style={s.arrow}>{on && <ArrowRight size={28} color={color.brandBlack} />}</View>
              <Flag code={item.code} width={Math.round(SIZE[d] * 1.2)} />
              <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[s.name, { fontSize: SIZE[d], letterSpacing: track(SIZE[d]) }, on && s.nameOn]}>{item.name}</Text>
            </Pressable>
          );
        }}
      />
      {/* The rows far from the middle are blurred as well as faded, like the reference. */}
      <View pointerEvents="none" style={[s.blur, { top: 0, height: ITEM * (SHOWN / 2 - 1.5) }]}><ProgressiveBlur edge="top" /></View>
      <View pointerEvents="none" style={[s.blur, { bottom: 0, height: ITEM * (SHOWN / 2 - 1.5) }]}><ProgressiveBlur edge="bottom" /></View>
    </View>
  );
}

const s = StyleSheet.create({
  blur: { position: "absolute", left: 0, right: 0 },
  row: { height: ITEM, flexDirection: "row", alignItems: "center", gap: space.s12 },
  arrow: { width: 32, alignItems: "center" },
  name: { flex: 1, fontFamily: font.semibold, color: color.charcoal },
  nameOn: { color: color.brandBlack },
});
