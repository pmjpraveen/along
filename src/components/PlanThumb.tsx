import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import { findPlacePhoto } from "../api/placePhoto";
import { radius } from "../theme/tokens";

// The photo on the left of a plan card: Wikipedia's lead photo for the plan's place, looked up once per place. Nothing is drawn when the
// plan has no place or no photo is found, so the card keeps its full width.
const found = new Map<string, string | null>();
export function PlanThumb({ place }: { place: string | null }) {
  const [uri, setUri] = useState<string | null>(place ? found.get(place) ?? null : null);
  useEffect(() => {
    if (!place) return;
    if (found.has(place)) { setUri(found.get(place) ?? null); return; }
    const ctl = new AbortController();
    findPlacePhoto(place, ctl.signal, 320).then((u) => { if (!ctl.signal.aborted) { found.set(place, u); setUri(u); } });
    return () => ctl.abort();
  }, [place]);
  return uri ? <Image source={{ uri }} contentFit="cover" transition={150} accessibilityRole="image" accessibilityLabel={`Photo of ${place}`} style={s.photo} /> : null;
}

const s = StyleSheet.create({ photo: { width: 88, height: 88, borderRadius: radius.input, borderCurve: "continuous" } });
