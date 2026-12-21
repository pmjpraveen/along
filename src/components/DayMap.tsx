import { useState } from "react";
import { Image } from "expo-image";
import { Linking, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Polyline, Text as SvgText } from "react-native-svg";
import { Pressable } from "./Pressable";
import { fitRoute, Place, tilesFor, TILE } from "../domain/maps";
import { color, radius, type } from "../theme/tokens";

const HEIGHT = 220;
const HEADERS = { "User-Agent": "along-app/1.0 (https://getalong.xyz)" };   // OpenStreetMap blocks tile requests that do not identify the app
const COPYRIGHT = "https://www.openstreetmap.org/copyright";

// One day on a map: numbered pins in the day's order, joined by a straight line (not a road route). Drawn from OpenStreetMap tiles with
// plain images and SVG, so it needs no map SDK or key. It never scrolls or zooms; tapping it opens the day's directions in the phone's maps app.
export function DayMap({ stops, routeUrl }: { stops: Place[]; routeUrl: string | null }) {
  const [width, setWidth] = useState(0);
  const fit = fitRoute(stops, width, HEIGHT);
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`Map of this day's ${stops.length} stops. Open in Maps`} disabled={!routeUrl} onPress={() => routeUrl && Linking.openURL(routeUrl)} style={s.frame}>
      <View testID="day-map" style={s.map} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
        {fit && tilesFor(fit.center, width, HEIGHT, fit.zoom).map((t) => (
          <Image key={t.key} source={{ uri: t.uri, headers: HEADERS }} cachePolicy="memory-disk" transition={0} accessible={false} style={[s.tile, { left: t.left, top: t.top }]} />
        ))}
        {fit && (
          <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill} pointerEvents="none">
            {fit.pins.length > 1 && <Polyline points={fit.pins.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={color.brandBlack} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" strokeDasharray="1 6" />}
            {fit.pins.map((p) => (
              <G key={p.n}>
                <Circle cx={p.x} cy={p.y} r={13} fill={color.brandBlack} stroke={color.paper} strokeWidth={2} />
                <SvgText x={p.x} y={p.y + 4.5} fontSize={13} fontWeight="700" fill={color.paper} textAnchor="middle">{String(p.n)}</SvgText>
              </G>
            ))}
          </Svg>
        )}
        <Pressable accessibilityRole="link" accessibilityLabel="Map data from OpenStreetMap contributors" hitSlop={8} dip={false} onPress={() => Linking.openURL(COPYRIGHT)} style={s.credit}>
          <Text maxFontSizeMultiplier={1.2} style={s.creditText}>© OpenStreetMap contributors</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  frame: { padding: 3, borderRadius: radius.card, borderCurve: "continuous", backgroundColor: color.paper },
  map: { height: HEIGHT, borderRadius: radius.input, borderCurve: "continuous", overflow: "hidden", backgroundColor: color.neutralWash },
  tile: { position: "absolute", width: TILE, height: TILE },
  credit: { position: "absolute", right: 4, bottom: 4, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.8)" },
  creditText: { fontFamily: type.fieldMessage.fontFamily, fontSize: 10, lineHeight: 14, color: color.charcoal },
});
