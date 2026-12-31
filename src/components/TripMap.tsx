import { ReactNode, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { searchPlaces } from "../api/placeSearch";
import type { Place } from "../domain/maps";
import { DayMap } from "./DayMap";
import { radius, routeColors, space } from "../theme/tokens";

// A destination is looked up once per app run: the search service asks callers to cache.
const found = new Map<string, { lat: number; lng: number }>();

export type Focus = { day: number; stop: Place; title: string };
type Props = { place: string; days: { stops: Place[]}[]; focus: Focus | null; height: number; top: number; fallback: ReactNode };

// The trip page's top map: every day's route at once, the pins numbered straight through the trip. A day on its own is numbered from 1. With no pinned plans it shows the destination. `fallback` shows when there is neither (offline, or a
// name the search does not know). `focus` is the plan being read: the map moves to it and shows that day alone, numbered in order.
export function TripMap({ place, days, focus, height, top, fallback }: Props) {
  const [at, setAt] = useState<(Place & { of: string }) | null>(null);
  useEffect(() => {
    if (!place) return;
    const known = found.get(place);
    if (known) { setAt({ of: place, name: place, ...known }); return; }
    const stop = new AbortController();
    searchPlaces(place, stop.signal).then((r) => {
      const p = r.ok ? r.places[0] : null;
      if (!p || stop.signal.aborted) return;
      found.set(place, { lat: p.lat, lng: p.lng });
      setAt({ of: place, name: place, lat: p.lat, lng: p.lng });
    });
    return () => stop.abort();
  }, [place]);
  const around = at?.of === place ? at : null;
  const mapped = days.map((d, n) => ({ ...d, n })).filter((d) => d.stops.length > 0);
  const only = mapped.length === 1 ? mapped[0] : mapped.find((d) => d.n === focus?.day) ?? null;
  const routes = useMemo(
    () => (only ? [only] : mapped).map((d) => ({ stops: d.stops, color: routeColors[d.n % routeColors.length], from: only ? 0 : mapped.filter((x) => x.n < d.n).reduce((sum, x) => sum + x.stops.length, 0) })),
    [days, focus],
  );
  if (!around && !mapped.length) return <>{fallback}</>;
  return (
    <View accessibilityLabel={focus ? `Map of ${place}, at ${focus.title}` : `Map of ${place}`}>
      <DayMap routes={routes} around={around} focus={focus?.stop ?? null} focusName={focus?.title} height={height} top={top} bottom={radius.sheet + space.s8} />
    </View>
  );
}
