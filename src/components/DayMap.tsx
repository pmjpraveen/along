import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Image } from "expo-image";
import { GestureResponderEvent, Linking, PanResponder, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Polyline, Text as SvgText } from "react-native-svg";
import { Pressable } from "./Pressable";
import { fitRoute, glideView, MIN_ZOOM, pinchSteps, pinsAt, Place, shiftCenter, tilesFor, TILE, View as MapView, zoomBy } from "../domain/maps";
import { color, radius, space, type } from "../theme/tokens";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { motion } from "../theme/motion";

const STOP_ZOOM = 13;   // close enough to place one stop among its streets
const NAME_W = 220;   // the widest a stop's name gets before it wraps
const TOWN_ZOOM = 11;   // a town and its surroundings, when there are no stops to fit
const HEADERS = { "User-Agent": "along-app/1.0 (https://getalong.xyz)" };   // OpenStreetMap blocks tile requests that do not identify the app
const COPYRIGHT = "https://www.openstreetmap.org/copyright";

// A pin: a dot in a white ring. `glow` marks the one that matters (the plan being read, or the destination alone) with a soft halo.
function Dot({ x, y, r, fill = color.mapPin, glow = false }: { x: number; y: number; r: number; fill?: string; glow?: boolean }) {
  return (
    <>
      {glow && <Circle cx={x} cy={y} r={r * 2.2} fill={fill} fillOpacity={0.2} />}
      <Circle cx={x} cy={y} r={r} fill={fill} stroke={color.paper} strokeWidth={3} />
    </>
  );
}

// Tiles exist only at whole zoom levels, so a view in between (mid-glide) is the nearest level, scaled. A coarser level lies underneath,
// so ground that has not loaded yet is blurred rather than blank.
function Tiles({ view, width, height }: { view: MapView; width: number; height: number }) {
  return [-3, 0].map((coarser) => {
    const level = Math.max(MIN_ZOOM, Math.round(view.zoom) + coarser);
    const k = 2 ** (view.zoom - level);
    const w = width / k, h = height / k;
    return (
      <View key={coarser} style={{ position: "absolute", left: (width - w) / 2, top: (height - h) / 2, width: w, height: h, transform: [{ scale: k }] }}>
        {tilesFor(view.center, w, h, level).map((t) => (
          <Image key={t.key} source={{ uri: t.uri, headers: HEADERS }} cachePolicy="memory-disk" transition={0} accessible={false} style={[s.tile, { left: t.left, top: t.top }]} />
        ))}
      </View>
    );
  });
}

// The trip page's top map: numbered pins in each day's order, joined by straight lines (not road routes). Drawn from OpenStreetMap tiles with
// plain images and SVG, so it needs no map SDK or key. It opens fitted to every stop, in the part that the page's buttons (`top`) and sheet
// (`bottom`) leave clear; `around` centres it when there are no stops. One finger drags it and two pinch it, and it tells the page
// `focus` moves it to one stop and enlarges that pin.
export type Route = { stops: Place[]; color: string; from?: number };   // `from`: how many pins are numbered before this route
type Props = { routes: Route[]; around?: Place | null; focus?: Place | null; focusName?: string; height: number; top: number; bottom: number };

export function DayMap({ routes, around, focus, focusName, height, top, bottom }: Props) {
  const [width, setWidth] = useState(0);
  const all = useMemo(() => routes.flatMap((r) => r.stops), [routes]);
  // The stops are fitted into the part of the map that the page's buttons and sheet leave clear.
  const fit = useMemo(() => {
    const view = focus && width > 0 ? { zoom: STOP_ZOOM, center: focus } : all.length ? fitRoute(all, width, height - top - bottom, space.s24) : around && width > 0 ? { zoom: TOWN_ZOOM, center: around } : null;
    return view && { zoom: view.zoom, center: shiftCenter(view, 0, (top - bottom) / 2).center };
  }, [all, around, focus, width, height, top, bottom]);
  const [view, setView] = useState<MapView | null>(null);
  // When what the map should show changes, it glides there from what is on screen. With Reduce Motion it simply changes.
  const reduced = useReducedMotion();
  const [glide, setGlide] = useState<MapView | null>(null);
  const onScreen = useRef<MapView | null>(null);
  useLayoutEffect(() => {
    const from = onScreen.current;
    setView(null);
    setGlide(null);
    if (!from || !fit || reduced) return;
    let frame = 0, start = 0;
    const step = (now: number) => {
      start = start || now;
      const t = (now - start) / motion.mapGlideMs;
      setGlide(t < 1 ? glideView(from, fit, t, width) : null);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    setGlide(from);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [fit?.zoom, fit?.center.lat, fit?.center.lng]);
  const shown = view ?? glide ?? fit;
  useLayoutEffect(() => { onScreen.current = shown; });

  // A drag or a pinch on the map moves the map, never the page.
  // During a pinch the map is scaled live; when the fingers lift (or the scale reaches 2x or half) it settles on a whole zoom level.
  const [scale, setScale] = useState(1);
  const live = useRef({ view: shown, start: shown, d0: 0, pinched: false });
  live.current.view = shown;
  const pan = useMemo(() => {
    const dist = (e: GestureResponderEvent) => { const t = e.nativeEvent.touches; return t.length >= 2 ? Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY) : 0; };
    const settle = (ratio: number) => {
      const v = live.current.view;
      if (v) { const next = zoomBy({ zoom: v.zoom, center: v.center }, pinchSteps(ratio)); live.current.view = next; setView(next); }
      setScale(1);
    };
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: (e) => dist(e) > 0,
      onMoveShouldSetPanResponderCapture: (e) => dist(e) > 0,
      onMoveShouldSetPanResponder: (_, g) => !!live.current.view && Math.hypot(g.dx, g.dy) > 4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => { live.current.start = live.current.view; live.current.d0 = dist(e); live.current.pinched = live.current.d0 > 0; },
      onPanResponderMove: (e, g) => {
        const d = dist(e);
        if (d > 0) {
          live.current.pinched = true;
          if (!live.current.d0) live.current.d0 = d;
          const ratio = d / live.current.d0;
          if (ratio >= 2 || ratio <= 0.5) { settle(ratio); live.current.d0 = d; } else setScale(ratio);
        } else if (live.current.d0) {
          return;   // one finger lifted mid-pinch: wait for the release
        } else if (!live.current.pinched) {
          const s = live.current.start;
          if (s) setView(shiftCenter({ zoom: Math.round(s.zoom), center: s.center }, g.dx, g.dy));
        }
      },
      onPanResponderRelease: () => { if (live.current.d0) settle(scaleRef.current); live.current.d0 = 0; live.current.pinched = false; },
      onPanResponderTerminate: () => { setScale(1); live.current.d0 = 0; live.current.pinched = false; },
    });
  }, []);
  const scaleRef = useRef(1);
  scaleRef.current = scale;

  const here = shown && focus ? pinsAt([focus], shown, width, height)[0] : null;   // where the plan being read is, for its name
  const lines = shown ? routes.map((r) => ({ ...r, pins: pinsAt(r.stops, shown, width, height) })) : [];
  return (
    <View>
      <View testID="trip-map" style={[s.map, { height }]} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} {...pan.panHandlers}>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ scale }] }]}>
        {shown && <Tiles view={shown} width={width} height={height} />}
        {/* The map's own colours, lifted a little towards white so the routes and pins stand out. */}
        <View style={s.lift} />
        {shown && (
          <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            {!all.length && around && pinsAt([around], shown, width, height).map((p) => <G key="place"><Dot x={p.x} y={p.y} r={10} glow /></G>)}
            {lines.map((r, k) => r.pins.length > 1 && <Polyline key={k} points={r.pins.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={r.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" strokeDasharray="1 6" />)}
            {lines.map((r, k) => [...r.pins].sort((a, b) => Number(r.stops[a.n - 1] === focus) - Number(r.stops[b.n - 1] === focus)).map((p) => {
              const read = !!focus && r.stops[p.n - 1] === focus;
              const size = read ? 18 : 11;
              return (
                <G key={`${k}-${p.n}`}>
                  <Dot x={p.x} y={p.y} r={size} fill={r.color} glow={read} />
                  <SvgText x={p.x} y={p.y + (read ? 5 : 4)} fontSize={read ? 14 : 11} fontWeight="700" fill={color.paper} textAnchor="middle">{String((r.from ?? 0) + p.n)}</SvgText>
                </G>
              );
            }))}
          </Svg>
        )}
        {here && !!focusName && (
          <View style={[s.nameBox, { left: here.x - NAME_W / 2, bottom: height - here.y + 26 }]}>
            <Text maxFontSizeMultiplier={1.3} numberOfLines={2} style={s.name}>{focusName}</Text>
          </View>
        )}
        </View>
        <Pressable accessibilityRole="link" accessibilityLabel="Map data from OpenStreetMap contributors" hitSlop={8} dip={false} onPress={() => Linking.openURL(COPYRIGHT)} style={[s.credit, { bottom }]}>
          <Text maxFontSizeMultiplier={1.2} style={s.creditText}>© OpenStreetMap contributors</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  map: { overflow: "hidden", backgroundColor: color.neutralWash },
  lift: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color.mapLift },
  nameBox: { position: "absolute", width: NAME_W, alignItems: "center" },
  name: { ...type.fieldMessage, textAlign: "center", color: color.brandBlack, backgroundColor: color.paper, borderRadius: radius.input, overflow: "hidden", paddingHorizontal: space.s8, paddingVertical: space.s4 },
  tile: { position: "absolute", width: TILE, height: TILE },
  credit: { position: "absolute", right: 4, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.8)" },
  creditText: { fontFamily: type.fieldMessage.fontFamily, fontSize: 10, lineHeight: 14, color: color.charcoal },
});
