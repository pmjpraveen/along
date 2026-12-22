import { useEffect, useRef, type ReactNode } from "react";
import { View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { haptic } from "../haptics";
import { motion } from "../theme/motion";

export type ReorderRow = { id: string; node: ReactNode; draggable: boolean };

// A column of rows. Press and hold a row, then drag it: the others slide out of the way, and letting go calls onMove(from, to). Only the
// dragged row follows the finger, on the UI thread; the parent reorders its list in onMove. Rows may differ in height.
export function ReorderList({ rows, gap, onMove, onHold }: { rows: ReorderRow[]; gap: number; onMove: (from: number, to: number) => void; onHold?: (hold: boolean) => void }) {
  const ys = useSharedValue<number[]>([]);
  const hs = useSharedValue<number[]>([]);
  const seen = useRef<{ y: number[]; h: number[] }>({ y: [], h: [] });   // every row's place so far; each row adds to this, then the whole list goes to the UI thread
  const active = useSharedValue(-1);
  const target = useSharedValue(-1);
  const dragY = useSharedValue(0);
  const order = rows.map((r) => r.id).join();
  // A drop reorders the list; once the rows are in their new places the dragged one stops being offset.
  useEffect(() => { active.value = -1; target.value = -1; dragY.value = 0; onHold?.(false); }, [order]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ gap }}>
      {rows.map((r, i) => (
        <Row key={r.id} i={i} n={rows.length} gap={gap} draggable={r.draggable} ys={ys} hs={hs} seen={seen} active={active} target={target} dragY={dragY} onMove={onMove} onHold={onHold}>{r.node}</Row>
      ))}
    </View>
  );
}

type RowProps = {
  i: number; n: number; gap: number; draggable: boolean; children: ReactNode;
  seen: { current: { y: number[]; h: number[] } };
  ys: SharedValue<number[]>; hs: SharedValue<number[]>; active: SharedValue<number>; target: SharedValue<number>; dragY: SharedValue<number>;
  onMove: (from: number, to: number) => void; onHold?: (hold: boolean) => void;
};

function Row({ i, n, gap, draggable, children, seen, ys, hs, active, target, dragY, onMove, onHold }: RowProps) {
  const reduce = useReducedMotion();
  const picked = () => { haptic.select(); onHold?.(true); };
  const pan = Gesture.Pan()
    .enabled(draggable && n > 1)
    .activateAfterLongPress(350)
    .onStart(() => { active.value = i; target.value = i; dragY.value = 0; scheduleOnRN(picked); })
    .onUpdate((e) => {
      dragY.value = e.translationY;
      const c = ys.value[i] + hs.value[i] / 2 + e.translationY;
      let t = i;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const mid = ys.value[j] + hs.value[j] / 2;
        if (j < i && c < mid && j < t) t = j;
        if (j > i && c > mid && j > t) t = j;
      }
      target.value = t;
    })
    .onEnd(() => { if (target.value !== i) scheduleOnRN(onMove, i, target.value); })
    .onFinalize(() => {
      if (active.value === i && target.value === i) { active.value = -1; target.value = -1; dragY.value = withTiming(0, { duration: reduce ? 0 : motion.fadeMs }); scheduleOnRN(onHold ?? noop, false); }
    });

  const style = useAnimatedStyle(() => {
    const a = active.value;
    if (a === i) return { zIndex: 10, transform: [{ translateY: dragY.value }, { scale: reduce ? 1 : 1.02 }] };
    let shift = 0;
    if (a >= 0) {
      const t = target.value;
      const d = (hs.value[a] ?? 0) + gap;
      if (a < t && i > a && i <= t) shift = -d;
      else if (a > t && i < a && i >= t) shift = d;
    }
    return { zIndex: 0, transform: [{ translateY: withTiming(shift, { duration: reduce ? 0 : motion.pressMs }) }, { scale: 1 }] };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={style} onLayout={(e) => {
        const { y, height } = e.nativeEvent.layout;
        seen.current.y[i] = y; seen.current.h[i] = height;
        ys.value = [...seen.current.y]; hs.value = [...seen.current.h];
      }}>{children}</Animated.View>
    </GestureDetector>
  );
}
const noop = (_hold: boolean) => {};
