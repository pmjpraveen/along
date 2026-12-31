// Colours come from the Figma design system (Wise UI Kit, "colours" page) in its own three groups, with the Figma variable
// names in the comments. Screens use the flat `color` below, which is built from these groups so there is one source.

// Core colours
export const core = {
  brightGreen: "#9fe870",   // core/bright green
  forestGreen: "#163300",   // core/forest green
} as const;

// Secondary colours
export const secondary = {
  brightYellow: "#ffeb69", brightBlue: "#a0e1e1",   // secondary/bright *: the warning and neutral badge tints
  darkGold: "#3a341c",                               // secondary/dark gold: the warning badge label
} as const;

// Product colours (semantic roles)
export const product = {
  content: { primary: "#0f0f0f", secondary: "rgba(15,15,15,0.5)", tertiary: "rgba(15,15,15,0.5)" },   // primary text, then the same ink at half strength for everything secondary or quieter
  interactive: { secondary: "#868685" },                                         // placeholder text and disabled labels
  background: { screen: "#ffffff", neutral: "rgba(22,51,0,0.08)" },              // #16330014
  border: { neutral: "rgba(14,15,12,0.12)" },                                     // #0e0f0c1f
  sentiment: { negative: "#cb272f", positive: "#2f5711", warning: "#ffd11a" },
} as const;

// Button fills for the hovered (pointer) and pressed (finger down) states, by button type.
export const buttonState = {
  primary: { hover: "#383838", pressed: "#000000" },
  secondary: { hover: "#f4f4f4", pressed: "#ececec" },
  destructive: { hover: "#fdf2f2", pressed: "#fbe2e2" },
  tertiary: { hover: "#f4f4f4", pressed: "#e8e8e8" },
} as const;

// Fills for a tappable row (list item) when hovered by a pointer and when pressed.
export const rowState = { hover: "#f4f4f4", pressed: "#ececec" } as const;

export const color = {
  // Named as DESIGN.md names them, each pointing at its Figma source above.
  forestInk: core.forestGreen,
  brandBlack: "#0f0f0f", scrim: "rgba(0,0,0,0.25)", glass: "rgba(15,15,15,0.45)", toast: "rgba(0,0,0,0.85)",   // the neutral dim behind every sheet and dialog, the same as the native modal screens
   dateFill: "#0f0f0f", outline: "#e8e8e8", mapPin: "#d93a73", mapLift: "rgba(255,255,255,0.2)", cream: "#f8f4ed", inputBorder: "#d0d0d0", softGrey: "#f4f4f4", softGreyDeep: "#ebebeb", creamLift: "rgba(255,255,255,0.75)", iconInk: "#444444", buttonGrey: "#f4f1ef", obsidian: product.content.primary, charcoal: product.content.secondary, slate: product.content.tertiary, pebble: product.interactive.secondary,
  paper: product.background.screen, neutralWash: product.background.neutral, borderNeutral: product.border.neutral,
  darkGold: secondary.darkGold, updateGold: "#ffcc3d", alarmRed: product.sentiment.negative, positive: product.sentiment.positive, warning: product.sentiment.warning,
  // Neutral wash (Forest Green at 8%) flattened onto white, for surfaces that overlap and so must not show through each other.
  neutralSolid: "#ecefeb",
  // Not in the Figma palette.
  signalBlue: "#0b4c72",
} as const;

// One colour per person in the split bar. The legend under the bar names each, so colour is never the only cue.
export const splitColors = ["#b78cff", "#ffcc3d", "#a47f8a", "#5aa9e6", "#52b788", "#ff8a65"] as const;

// One colour per expense category: a strong one for the icon tile and the bar, and a pale one for the row. Each is named in the legend and the row, so colour is never the only cue.
export const categoryColors = {
  food: { solid: "#ff8a65", pale: "#fff0ea", ink: "#c4431f" }, stay: { solid: "#ffcc3d", pale: "#fff6d6", ink: "#8a6400" }, transport: { solid: "#5aa9e6", pale: "#eaf4fd", ink: "#1c6dab" },
  activities: { solid: "#52b788", pale: "#e8f6ee", ink: "#22734d" }, shopping: { solid: "#b78cff", pale: "#f1eafe", ink: "#6c3fc4" }, tickets: { solid: "#f48fb1", pale: "#fdeaf1", ink: "#b8336a" },
  groceries: { solid: "#9ccc65", pale: "#f0f7e6", ink: "#4a7a1c" }, fuel: { solid: "#a47f8a", pale: "#f3ecee", ink: "#72505a" }, other: { solid: "#9aa0a6", pale: "#f2f3f4", ink: "#545b62" },
} as const;

// Badge tints (Figma "badges"): each status colour at low strength behind its label.
const alpha = (hex: string, a: number) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${a})`;
};
export const tint = {
  error: alpha(product.sentiment.negative, 0.12),
  success: alpha(core.brightGreen, 0.3),
  warning: alpha(secondary.brightYellow, 0.4),
  neutral: alpha(secondary.brightBlue, 0.22),
} as const;

// Blends two #rrggbb colours: t = 0 is a, t = 1 is b. Used to draw gradients as thin strips.
export const mix = (a: string, b: string, t: number) =>
  "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");

// One colour per day's route on the trip map, the first the pin pink. Each pin also carries its day or stop number, so colour is never the only cue.
export const routeColors = ["#d93a73", "#6f00b1", "#0b6fa4", "#2f7a1f", "#b35c00", "#0f0f0f"] as const;

export const space = { s4: 4, s8: 8, s12: 12, s16: 16, s20: 20, s24: 24, s32: 32, s40: 40, s48: 48, s64: 64 } as const;

export const radius = { small: 10, pill: 9999, input: 12, card: 16, tile: 24, sheet: 28, xLarge: 32 } as const;

// Figma "item-shadow-light": drop shadow, offset (0, 6), blur 20, black at 8%. RN's shadowRadius is half the blur.
export const shadow = {
  sheetOverMap: { boxShadow: "0 -6px 20px rgba(0,0,0,0.14)" },   // a soft lift along the top of the plans sheet where it meets the trip map
  itemLight: { shadowColor: "#000000", shadowOffset: { width: 0, height: 6 }, shadowRadius: 10, shadowOpacity: 0.08, elevation: 4 },
} as const;

// Only Regular 400, Medium 500 and SemiBold 600 are used; the display moments use SemiBold.
export const font = { regular: "Manrope-Regular", medium: "Manrope-Medium", semibold: "Manrope-SemiBold", bold: "Manrope-Bold" } as const;
export const handwritingFont = "Caveat_700Bold";   // marker-style handwriting, used only for the recap postcard
export const signatureFont = "MrsSaintDelafield";   // handwriting, used only for the signature on the passport data page

// Every size is set 2% tighter than its natural width (letterSpacing is in points, so 2% of the font size). Stamps and all-caps hero text track wider on purpose.
export const track = (fontSize: number) => Math.round(-0.02 * fontSize * 100) / 100;

export const type = {
  // Button labels (Figma "Body large bold" / "Body default bold"). The design system uses Inter SemiBold; Manrope Medium is the closest weight we ship.
  buttonLarge: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24, letterSpacing: track(16) },
  // Input fields (Figma "Body default bold" label, "Body large" value, "Body default" message).
  fieldLabel: { fontFamily: font.semibold, fontSize: 14, lineHeight: 22, letterSpacing: track(14) },
  fieldValue: { fontFamily: font.medium, fontSize: 16, lineHeight: 24, letterSpacing: track(16) },
  fieldMessage: { fontFamily: font.medium, fontSize: 14, lineHeight: 22, letterSpacing: track(14) },
  sheetTitle: { fontFamily: font.semibold, fontSize: 28, lineHeight: 32, letterSpacing: track(28) },
  buttonSmall: { fontFamily: font.semibold, fontSize: 14, lineHeight: 22, letterSpacing: track(14) },
  body: { fontFamily: font.medium, fontSize: 18, lineHeight: 26, letterSpacing: track(18) },
  label: { fontFamily: font.semibold, fontSize: 16, lineHeight: 20, letterSpacing: track(16) },
  pageTitle: { fontFamily: font.semibold, fontSize: 32, lineHeight: 38, letterSpacing: track(32) },   // the title at the top of every page
  display: { fontFamily: font.semibold, fontSize: 56, lineHeight: 54, letterSpacing: track(56) },
} as const;

// The darker pill behind a trip's dates: the trip's card colour darkened about 10%.
export const pillOn = (card: string) => mix(card, "#000000", 0.105);

// The passport cover's embossing and its colour before a country is chosen, the opening animation and the confetti: brand art, so named here
// rather than scattered through screens.
export const passportArt = { gold: "#e8cf8a", defaultCover: "#1f6f78", goldFrame: "rgba(232,207,138,0.35)" } as const;
// The recap postcard: its airmail border, its headings and its paper.
export const postcardArt = { red: "#d8433a", blue: "#2f55a4", cream: "#fffaf0" } as const;
export const splashArt = { background: "#0f0f0f", ink: "#ffffff" } as const;
export const confettiColors = ["#ffcc3d", "#ffad00", "#ff4b00", "#de005a", "#6f00b1", "#002385"] as const;

// Every round icon button on a page or sheet (back, close, history, options): white with a thin outline. Buttons over photos and maps stay glass.
export const iconButtonFill = { backgroundColor: color.paper, borderWidth: 1, borderColor: color.outline } as const;
