import { color, palette, product } from "./tokens";

// Neutrals are read from the Figma colour variables; anything with a hue must be a palette shade. If a token drifts, this fails.
test("product colours hold, with neutral (never green-tinted) wash and border", () => {
  expect(product.content).toEqual({ primary: "#0f0f0f", secondary: "rgba(15,15,15,0.5)", tertiary: "rgba(15,15,15,0.5)" });
  expect(product.interactive).toEqual({ secondary: "#868685" });
  expect(product.background).toEqual({ screen: "#ffffff", neutral: "rgba(15,15,15,0.05)" });
  expect(product.border).toEqual({ neutral: "rgba(15,15,15,0.1)" });
  expect(product.sentiment).toEqual({ negative: palette.red[600], positive: palette.green[700], warning: palette.yellow[300] });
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
