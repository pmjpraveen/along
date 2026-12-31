// Colours: the neutrals are written out here, everything with a hue points at a shade of `palette`.

// The full colour ramps, 900 (darkest) to 50 (palest), for new work to pick from. Every non-neutral colour in the app comes from here.
export const palette = {
  magenta: { 900: "#50003f", 800: "#891869", 700: "#a91a90", 600: "#ca26a5", 500: "#e142bc", 400: "#f877d2", 300: "#fface5", 200: "#ffcef2", 100: "#fedff3", 50: "#feeff9" },
  purple: { 900: "#3a1659", 800: "#633495", 700: "#7c3ec3", 600: "#944de7", 500: "#a964f7", 400: "#c490f9", 300: "#ddb9ff", 200: "#ebd5ff", 100: "#f2e3ff", 50: "#f9f1ff" },
  blue: { 900: "#002661", 800: "#1948a3", 700: "#175bcc", 600: "#266ef1", 500: "#068bee", 400: "#6daafb", 300: "#a9c9ff", 200: "#cddeff", 100: "#dee9fe", 50: "#eff4fe" },
  teal: { 900: "#002d33", 800: "#1a535a", 700: "#016974", 600: "#007f8c", 500: "#0095a4", 400: "#01b8ca", 300: "#77d5e3", 200: "#b0e7ef", 100: "#cdeef3", 50: "#e2f8fb" },
  green: { 900: "#002f14", 800: "#0d572d", 700: "#166c3b", 600: "#0e8345", 500: "#009a51", 400: "#06c167", 300: "#7fd99a", 200: "#b1eac2", 100: "#d3efda", 50: "#eaf6ed" },
  lime: { 900: "#1b2d00", 800: "#365310", 700: "#3f6900", 600: "#4f7f06", 500: "#5b9500", 400: "#77b71c", 300: "#a6d467", 200: "#cae6a0", 100: "#deeec6", 50: "#eef6e3" },
  yellow: { 900: "#392300", 800: "#6b4100", 700: "#845201", 600: "#9f6402", 500: "#b97502", 400: "#d79900", 300: "#f6bc2f", 200: "#ffd688", 100: "#fbe5b6", 50: "#fdf2dc" },
  amber: { 900: "#3e2000", 800: "#6b4100", 700: "#904a07", 600: "#a95f03", 500: "#c46e00", 400: "#df9500", 300: "#ffb749", 200: "#ffc67c", 100: "#ffe4b7", 50: "#fff1e1" },
  orange: { 900: "#461a00", 800: "#823006", 700: "#a33b04", 600: "#c54600", 500: "#e65300", 400: "#fc823a", 300: "#ffb48c", 200: "#ffd3bc", 100: "#fee2d4", 50: "#fff0e9" },
  red: { 900: "#520810", 800: "#950f22", 700: "#bb032a", 600: "#de1135", 500: "#f83446", 400: "#fc7f79", 300: "#ffb2ab", 200: "#ffd2cd", 100: "#ffe1de", 50: "#fff0ee" },
} as const;

// Product colours (semantic roles)
export const product = {
  content: { primary: "#0f0f0f", secondary: "rgba(15,15,15,0.5)", tertiary: "rgba(15,15,15,0.5)" },   // primary text, then the same ink at half strength for everything secondary or quieter
  interactive: { secondary: "#868685" },                                         // placeholder text and disabled labels
  background: { screen: "#ffffff", neutral: "rgba(15,15,15,0.05)" },
  border: { neutral: "rgba(15,15,15,0.1)" },
  sentiment: { negative: palette.red[600], positive: palette.green[700], warning: palette.yellow[300] },
} as const;

// Button fills for the hovered (pointer) and pressed (finger down) states, by button type.
export const buttonState = {
  primary: { hover: "#383838", pressed: "#000000" },
  secondary: { hover: "#f4f4f4", pressed: "#ececec" },
  destructive: { hover: palette.red[700], pressed: palette.red[800] },
  tertiary: { hover: "#f4f4f4", pressed: "#e8e8e8" },
} as const;

// Fills for a tappable row (list item) when hovered by a pointer and when pressed.
export const rowState = { hover: "#f4f4f4", pressed: "#ececec" } as const;

export const color = {
  // Named as DESIGN.md names them, each pointing at its Figma source above.
  forestInk: palette.green[900],
  brandBlack: "#0f0f0f", scrim: "rgba(0,0,0,0.25)", glass: "rgba(15,15,15,0.45)", toast: "rgba(0,0,0,0.85)", snackbar: "#282828",   // the neutral dim behind every sheet and dialog, the same as the native modal screens
   dateFill: "#0f0f0f", outline: "#e8e8e8", mapPin: palette.magenta[600], mapLift: "rgba(255,255,255,0.2)", cream: "#f8f4ed", inputBorder: "#d0d0d0", softGrey: "#f4f4f4", skeleton: "#e8e8e8", softGreyDeep: "#ebebeb", creamLift: "rgba(255,255,255,0.75)", iconInk: "#444444", buttonGrey: "#f4f1ef", obsidian: product.content.primary, charcoal: product.content.secondary, slate: product.content.tertiary, pebble: product.interactive.secondary,
  paper: product.background.screen, neutralWash: product.background.neutral, borderNeutral: product.border.neutral,
  darkGold: palette.yellow[900], updateGold: palette.yellow[300], alarmRed: product.sentiment.negative, positive: product.sentiment.positive, warning: product.sentiment.warning,
  // The neutral wash flattened onto white, for surfaces that overlap and so must not show through each other.
  neutralSolid: "#f3f3f3",
  // Not in the Figma palette.
  signalBlue: palette.blue[800],
} as const;

// One colour per person in the split bar. The legend under the bar names each, so colour is never the only cue.
export const splitColors = [palette.purple[400], palette.yellow[300], palette.magenta[300], palette.blue[400], palette.green[400], palette.orange[400]] as const;

// One colour per expense category: a strong one for the icon tile and the bar, and a pale one for the row. Each is named in the legend and the row, so colour is never the only cue.
export const categoryColors = {
  food: { solid: palette.orange[400], pale: palette.orange[50], ink: palette.orange[700] }, stay: { solid: palette.yellow[400], pale: palette.yellow[50], ink: palette.yellow[700] }, transport: { solid: palette.blue[400], pale: palette.blue[50], ink: palette.blue[700] },
  activities: { solid: palette.green[400], pale: palette.green[50], ink: palette.green[700] }, shopping: { solid: palette.purple[400], pale: palette.purple[50], ink: palette.purple[700] }, tickets: { solid: palette.magenta[400], pale: palette.magenta[50], ink: palette.magenta[700] },
  groceries: { solid: palette.lime[400], pale: palette.lime[50], ink: palette.lime[700] }, fuel: { solid: palette.teal[400], pale: palette.teal[50], ink: palette.teal[700] }, other: { solid: "#9aa0a6", pale: "#f2f3f4", ink: "#545b62" },
} as const;

// Badge fills: a pale shade of each status colour behind its label.
export const tint = {
  error: palette.red[100],
  danger: palette.red[50],   // the circle behind a delete row's icon
  success: palette.green[100],
  warning: palette.yellow[100],
  neutral: palette.teal[100],
} as const;

// Blends two #rrggbb colours: t = 0 is a, t = 1 is b. Used to draw gradients as thin strips.
export const mix = (a: string, b: string, t: number) =>
  "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");

// One colour per day's route on the trip map, the first the pin pink. Each pin also carries its day or stop number, so colour is never the only cue.
export const routeColors = [palette.magenta[600], palette.purple[700], palette.blue[700], palette.green[700], palette.amber[600], "#0f0f0f"] as const;

export const space = { s4: 4, s8: 8, s12: 12, s16: 16, s20: 20, s24: 24, s32: 32, s40: 40, s48: 48, s64: 64 } as const;

export const radius = { small: 10, pill: 9999, input: 12, card: 16, tile: 24, sheet: 28, xLarge: 32 } as const;

// Figma "item-shadow-light": drop shadow, offset (0, 6), blur 20, black at 8%. RN's shadowRadius is half the blur.
export const shadow = {
  sheetOverMap: { boxShadow: "0 -6px 20px rgba(0,0,0,0.14)" },   // a soft lift along the top of the plans sheet where it meets the trip map
  snackbar: { boxShadow: "0 8px 28px rgba(0,0,0,0.22)" },   // the toast's wide soft drop
  floating: { boxShadow: "0 6px 28px rgba(0,0,0,0.14)" },   // a white button lifted off the page by a wide, faint shadow
  itemLight: { shadowColor: "#000000", shadowOffset: { width: 0, height: 6 }, shadowRadius: 10, shadowOpacity: 0.08, elevation: 4 },
} as const;

// Regular 400, Medium 500, SemiBold 600 and Bold 700; display moments use SemiBold, small spaced caps headings use Bold.
export const font = { regular: "Manrope-Regular", medium: "Manrope-Medium", semibold: "Manrope-SemiBold", bold: "Manrope-Bold" } as const;
export const handwritingFont = "Caveat_700Bold";   // marker-style handwriting, used only for the recap postcard
export const signatureFont = "MrsSaintDelafield";   // handwriting, used only for the signature on the passport data page

// Every size is set 2% tighter than its natural width (letterSpacing is in points, so 2% of the font size). Stamps and all-caps hero text track wider on purpose.
export const track = (fontSize: number) => Math.round(-0.02 * fontSize * 100) / 100;

export const type = {
  // Button labels (Figma "Body large bold" / "Body default bold"). The design system uses Inter SemiBold; we use Manrope SemiBold.
  buttonLarge: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24, letterSpacing: track(16) },
  // Input fields (Figma "Body default bold" label, "Body large" value, "Body default" message).
  fieldLabel: { fontFamily: font.semibold, fontSize: 14, lineHeight: 22, letterSpacing: track(14) },
  fieldValue: { fontFamily: font.medium, fontSize: 16, lineHeight: 24, letterSpacing: track(16) },
  fieldMessage: { fontFamily: font.medium, fontSize: 14, lineHeight: 22, letterSpacing: track(14) },
  sheetTitle: { fontFamily: font.semibold, fontSize: 28, lineHeight: 32, letterSpacing: track(28) },
  buttonSmall: { fontFamily: font.semibold, fontSize: 14, lineHeight: 22, letterSpacing: track(14) },
  body: { fontFamily: font.medium, fontSize: 18, lineHeight: 26, letterSpacing: track(18) },
  label: { fontFamily: font.semibold, fontSize: 16, lineHeight: 20, letterSpacing: track(16) },
  pageTitle: { fontFamily: font.bold, fontSize: 32, lineHeight: 38, letterSpacing: track(32) },   // the title at the top of every page
  display: { fontFamily: font.semibold, fontSize: 56, lineHeight: 54, letterSpacing: track(56) },
} as const;

// The darker pill behind a trip's dates: the trip's card colour darkened about 10%.
export const pillOn = (card: string) => mix(card, "#000000", 0.105);

// The passport cover's embossing and its colour before a country is chosen, the opening animation and the confetti: brand art, so named here
// rather than scattered through screens.
export const passportArt = { gold: "#e8cf8a", defaultCover: palette.teal[700], goldFrame: "rgba(232,207,138,0.35)" } as const;
// The recap postcard: its airmail border, its headings and its paper.
export const postcardArt = { red: palette.red[600], blue: palette.blue[700], cream: "#fffaf0" } as const;
export const splashArt = { background: "#0f0f0f", ink: "#ffffff", side: palette.blue[600], sideFar: palette.blue[800] } as const;
export const confettiColors = [palette.yellow[300], palette.amber[400], palette.orange[500], palette.magenta[600], palette.purple[700], palette.blue[800]] as const;

// Every round icon button on a page or sheet (back, close, history, options): white with a thin outline. Buttons over photos and maps stay glass.
export const iconButtonFill = { backgroundColor: color.paper, borderWidth: 1, borderColor: color.outline } as const;

// The band of light on a loading placeholder.
export const shimmer = "linear-gradient(to right, rgba(255,255,255,0), rgba(255,255,255,0.6), rgba(255,255,255,0))";

// The blue payment card behind Total spent: bright at the top left, deepening to the bottom right.
export const blueCardFill = { backgroundColor: palette.blue[700], experimental_backgroundImage: `linear-gradient(135deg, ${palette.blue[600]}, ${palette.blue[700]} 55%, ${palette.blue[800]})` } as const;
