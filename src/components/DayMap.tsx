import { useEffect, useMemo, useRef, useState } from "react";
import { Image } from "expo-image";
import { GestureResponderEvent, Linking, PanResponder, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Polyline, Text as SvgText } from "react-native-svg";
import { Pressable } from "./Pressable";
import { fitRoute, pinchSteps, pinsAt, Place, shiftCenter, tilesFor, TILE, View as MapView, zoomBy } from "../domain/maps";
import { Minus, Plus } from "../icons";
import { color, radius, type } from "../theme/tokens";

const HEIGHT = 240;
const HEADERS = { "User-Agent": "along-app/1.0 (https://getalong.xyz)" };   // OpenStreetMap blocks tile requests that do not identify the app
const COPYRIGHT = "https://www.openstreetmap.org/copyright";

// One day on a map: numbered pins in the day's order, joined by a straight line (not a road route). Drawn from OpenStreetMap tiles with plain
// images and SVG, so it needs no map SDK or key. It opens fitted to every stop. Pinch or the + and - buttons zoom; once zoomed in, dragging moves the map.
// While it shows the whole day a one-finger touch on it scrolls the page, so it never traps a scroll; a pinch or a drag on a zoomed-in map
// tells the page (onTouching) to hold still until the fingers lift. "Open in Maps" hands the day to the phone's maps app.
export function DayMap({ stops, routeUrl, onTouching }: { stops: Place[]; routeUrl: string | null; onTouching?: (touching: boolean) => void }) {
  const [width, setWidth] = useState(0);
  const fit = useMemo(() => fitRoute(stops, width, HEIGHT), [stops, width]);
  const [view, setView] = useState<MapView | null>(null);
  useEffect(() => setView(null), [fit?.zoom, fit?.center.lat, fit?.center.lng]);   // a new day or a new set of stops starts fitted again
  const shown = view ?? fit;

  // A pinch always takes over (two fingers never mean "scroll the page"). Dragging only takes over once the map is zoomed in past the fit.
  // During a pinch the map is scaled live; when the fingers lift (or the scale reaches 2x or half) it settles on a whole zoom level.
  useEffect(() => () => onTouching?.(false), []);   // never leave the page locked if the map goes away mid-touch
  const [scale, setScale] = useState(1);
  const live = useRef({ view: shown, fitZoom: fit?.zoom ?? 0, start: shown, d0: 0, pinched: false });
  live.current.view = shown; live.current.fitZoom = fit?.zoom ?? 0;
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
      onMoveShouldSetPanResponder: (_, g) => !!live.current.view && live.current.view.zoom > live.current.fitZoom && Math.hypot(g.dx, g.dy) > 4,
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
          if (s) setView(shiftCenter({ zoom: s.zoom, center: s.center }, g.dx, g.dy));
        }
      },
      onPanResponderRelease: () => { if (live.current.d0) settle(scaleRef.current); live.current.d0 = 0; live.current.pinched = false; },
      onPanResponderTerminate: () => { setScale(1); live.current.d0 = 0; live.current.pinched = false; },
    });
  }, []);
  const scaleRef = useRef(1);
  scaleRef.current = scale;

  const pins = shown ? pinsAt(stops, shown, width, HEIGHT) : [];
  const zoom = (step: number) => shown && setView(zoomBy({ zoom: shown.zoom, center: shown.center }, step));
  return (
    <View style={s.frame}>
      <View testID="day-map" style={s.map} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} {...pan.panHandlers}
        onTouchStart={(e) => { if (e.nativeEvent.touches.length >= 2 || (shown && fit && shown.zoom > fit.zoom)) onTouching?.(true); }}
        onTouchEnd={(e) => { if (e.nativeEvent.touches.length === 0) onTouching?.(false); }} onTouchCancel={() => onTouching?.(false)}>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ scale }] }]}>
        {shown && tilesFor(shown.center, width, HEIGHT, shown.zoom).map((t) => (
          <Image key={t.key} source={{ uri: t.uri, headers: HEADERS }} cachePolicy="memory-disk" transition={0} accessible={false} style={[s.tile, { left: t.left, top: t.top }]} />
        ))}
        {shown && (
          <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill} pointerEvents="none">
            {pins.length > 1 && <Polyline points={pins.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={color.brandBlack} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" strokeDasharray="1 6" />}
            {pins.map((p) => (
              <G key={p.n}>
                <Circle cx={p.x} cy={p.y} r={13} fill={color.brandBlack} stroke={color.paper} strokeWidth={2} />
                <SvgText x={p.x} y={p.y + 4.5} fontSize={13} fontWeight="700" fill={color.paper} textAnchor="middle">{String(p.n)}</SvgText>
              </G>
            ))}
          </Svg>
        )}
        </View>
        <View style={s.zoom}>
          <Pressable accessibilityRole="button" accessibilityLabel="Zoom in" onPress={() => zoom(1)} style={s.zoomBtn}><Plus size={20} color={color.brandBlack} strokeWidth={2} /></Pressable>
          <View style={s.zoomRule} />
          <Pressable accessibilityRole="button" accessibilityLabel="Zoom out" onPress={() => zoom(-1)} style={s.zoomBtn}><Minus size={20} color={color.brandBlack} strokeWidth={2} /></Pressable>
        </View>
        {routeUrl && (
          <Pressable accessibilityRole="link" accessibilityLabel="Open this day in Maps" hitSlop={6} onPress={() => Linking.openURL(routeUrl)} style={s.open}>
            <Text maxFontSizeMultiplier={1.2} style={s.openText}>Open in Maps</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="link" accessibilityLabel="Map data from OpenStreetMap contributors" hitSlop={8} dip={false} onPress={() => Linking.openURL(COPYRIGHT)} style={s.credit}>
          <Text maxFontSizeMultiplier={1.2} style={s.creditText}>© OpenStreetMap contributors</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  frame: { padding: 3, borderRadius: radius.tile + 3, borderCurve: "continuous", backgroundColor: color.paper },
  map: { height: HEIGHT, borderRadius: radius.tile, borderCurve: "continuous", overflow: "hidden", backgroundColor: color.neutralWash },
  tile: { position: "absolute", width: TILE, height: TILE },
  zoom: { position: "absolute", right: 8, top: 8, borderRadius: radius.input, borderCurve: "continuous", backgroundColor: color.paper, overflow: "hidden" },
  zoomBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  zoomRule: { height: 1, backgroundColor: color.borderNeutral },
  open: { position: "absolute", left: 8, bottom: 8, minHeight: 32, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: color.paper, alignItems: "center", justifyContent: "center" },
  openText: { fontFamily: type.fieldMessage.fontFamily, fontSize: 13, lineHeight: 18, color: color.brandBlack },
  credit: { position: "absolute", right: 4, bottom: 4, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.8)" },
  creditText: { fontFamily: type.fieldMessage.fontFamily, fontSize: 10, lineHeight: 14, color: color.charcoal },
});
