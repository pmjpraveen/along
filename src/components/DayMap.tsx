import { useEffect, useMemo, useRef, useState } from "react";
import { Image } from "expo-image";
import { Linking, PanResponder, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Polyline, Text as SvgText } from "react-native-svg";
import { Pressable } from "./Pressable";
import { fitRoute, pinsAt, Place, shiftCenter, tilesFor, TILE, View as MapView, zoomBy } from "../domain/maps";
import { Minus, Plus } from "../icons";
import { color, radius, type } from "../theme/tokens";

const HEIGHT = 240;
const HEADERS = { "User-Agent": "along-app/1.0 (https://getalong.xyz)" };   // OpenStreetMap blocks tile requests that do not identify the app
const COPYRIGHT = "https://www.openstreetmap.org/copyright";

// One day on a map: numbered pins in the day's order, joined by a straight line (not a road route). Drawn from OpenStreetMap tiles with plain
// images and SVG, so it needs no map SDK or key. It opens fitted to every stop. The + and - buttons zoom; once zoomed in, dragging moves the map.
// While it shows the whole day a touch on it scrolls the page, so it never traps a scroll. "Open in Maps" hands the day to the phone's maps app.
export function DayMap({ stops, routeUrl }: { stops: Place[]; routeUrl: string | null }) {
  const [width, setWidth] = useState(0);
  const fit = useMemo(() => fitRoute(stops, width, HEIGHT), [stops, width]);
  const [view, setView] = useState<MapView | null>(null);
  useEffect(() => setView(null), [fit?.zoom, fit?.center.lat, fit?.center.lng]);   // a new day or a new set of stops starts fitted again
  const shown = view ?? fit;

  // Dragging only takes over once the map is zoomed in past the fit; at the fit, touches scroll the page.
  const live = useRef({ view: shown, fitZoom: fit?.zoom ?? 0, start: shown });
  live.current.view = shown; live.current.fitZoom = fit?.zoom ?? 0;
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => !!live.current.view && live.current.view.zoom > live.current.fitZoom && Math.hypot(g.dx, g.dy) > 4,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { live.current.start = live.current.view; },
    onPanResponderMove: (_, g) => { const s = live.current.start; if (s) setView(shiftCenter({ zoom: s.zoom, center: s.center }, g.dx, g.dy)); },
  }), []);

  const pins = shown ? pinsAt(stops, shown, width, HEIGHT) : [];
  const zoom = (step: number) => shown && setView(zoomBy({ zoom: shown.zoom, center: shown.center }, step));
  return (
    <View style={s.frame}>
      <View testID="day-map" style={s.map} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} {...pan.panHandlers}>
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
  frame: { padding: 3, borderRadius: radius.card, borderCurve: "continuous", backgroundColor: color.paper },
  map: { height: HEIGHT, borderRadius: radius.input, borderCurve: "continuous", overflow: "hidden", backgroundColor: color.neutralWash },
  tile: { position: "absolute", width: TILE, height: TILE },
  zoom: { position: "absolute", right: 8, top: 8, borderRadius: radius.input, borderCurve: "continuous", backgroundColor: color.paper, overflow: "hidden" },
  zoomBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  zoomRule: { height: 1, backgroundColor: color.borderNeutral },
  open: { position: "absolute", left: 8, bottom: 8, minHeight: 32, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: color.paper, alignItems: "center", justifyContent: "center" },
  openText: { fontFamily: type.fieldMessage.fontFamily, fontSize: 13, lineHeight: 18, color: color.brandBlack },
  credit: { position: "absolute", right: 4, bottom: 4, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.8)" },
  creditText: { fontFamily: type.fieldMessage.fontFamily, fontSize: 10, lineHeight: 14, color: color.charcoal },
});
