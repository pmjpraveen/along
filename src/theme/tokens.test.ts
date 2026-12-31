import { color, palette, product } from "./tokens";

// Neutrals are read from the Figma colour variables; anything with a hue must be a palette shade. If a token drifts, this fails.
test("product colours match Figma, including the two 8% and 12% tints", () => {
  expect(product.content).toEqual({ primary: "#0f0f0f", secondary: "rgba(15,15,15,0.5)", tertiary: "rgba(15,15,15,0.5)" });
  expect(product.interactive).toEqual({ secondary: "#868685" });
  expect(product.background).toEqual({ screen: "#ffffff", neutral: "rgba(22,51,0,0.08)" });
  expect(product.border).toEqual({ neutral: "rgba(14,15,12,0.12)" });
  expect(product.sentiment).toEqual({ negative: palette.red[600], positive: palette.green[700], warning: palette.yellow[300] });
});

test("the 8-digit hex the Figma file reports converts to the rgba the app uses", () => {
  const rgba = (hex: string) => {
    const [r, g, b, a] = [1, 3, 5, 7].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return `rgba(${r},${g},${b},${Math.round((a / 255) * 100) / 100})`;
  };
  expect(rgba("#16330014")).toBe(product.background.neutral);
  expect(rgba("#0e0f0c1f")).toBe(product.border.neutral);
});

test("the flat colours screens use each point at their Figma source", () => {
  expect(color.forestInk).toBe(palette.green[900]);
  expect(color.obsidian).toBe(product.content.primary);
  expect(color.charcoal).toBe(product.content.secondary);
  expect(color.slate).toBe(product.content.tertiary);
  expect(color.pebble).toBe(product.interactive.secondary);
  expect(color.alarmRed).toBe(product.sentiment.negative);
  expect(color.neutralWash).toBe(product.background.neutral);
});
