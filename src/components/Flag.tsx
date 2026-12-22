import { Image } from "expo-image";
import { Text } from "react-native";
import { flagOf } from "../domain/countries";
import { FLAG_ASSETS } from "./flagAssets";

// A country's flag (Flagpack artwork, cropped to a circle). A code with no artwork falls back to the emoji flag. Decorative: the country is named in text beside it.
export function Flag({ code, width = 32 }: { code: string; width?: number }) {
  const asset = FLAG_ASSETS[code.toLowerCase()];
  if (!asset) return <Text style={{ fontSize: width * 0.7 }}>{flagOf(code)}</Text>;
  return <Image accessible={false} accessibilityIgnoresInvertColors source={asset} contentFit="cover" style={{ width, height: width, borderRadius: width / 2 }} />;
}
