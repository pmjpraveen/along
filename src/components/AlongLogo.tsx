import Svg, { Path } from "react-native-svg";
import { SCRIPT_D, SCRIPT_W } from "./alongScript";

// The along wordmark, handwritten (951 x 282). Pass a width; the height follows.
export const LOGO_W_UNITS = SCRIPT_W;
const LOGO_H_UNITS = 282;

// The wordmark's path alone, so a caller can draw it inside its own <Svg>.
export function LogoPaths({ fill = "#fff" }: { fill?: string }) {
  return <Path d={SCRIPT_D} fill={fill} fillRule="evenodd" clipRule="evenodd" />;
}

export function AlongLogo({ width, fill = "#fff" }: { width: number; fill?: string }) {
  return (
    <Svg width={width} height={(width * LOGO_H_UNITS) / LOGO_W_UNITS} viewBox={`0 0 ${LOGO_W_UNITS} ${LOGO_H_UNITS}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <LogoPaths fill={fill} />
    </Svg>
  );
}
