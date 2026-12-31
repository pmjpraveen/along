# Along — Style Reference
> plain white pages, near-black type and glossy black actions; the trip photos bring the colour.

**Theme:** light. Forest Ink cards and sections invert the canvas for emphasis; there is no full dark theme in the MLP.
**Platform:** iOS + Android, phone-first, React Native (Expo). All sizes are density-independent: 1 unit = 1pt on iOS, 1dp on Android. Text scales with the system font size.
**Font:** Geist Sans, one family for everything.

Along is personal, calm and travel-oriented. Pages are plain white, text is near-black with one quieter grey, the primary action is a glossy black pill, and colour comes from trip photos and the trip card colours. Display type is Geist Medium, tightly tracked and set large at the moments that matter. Every screen says each thing once: one total, one list, one way in.

## Current styling — the refresh that supersedes anything below that disagrees

The app moved from the green look to a neutral one. Where a section further down still says Bright Green or Forest Ink for a button, a field or a text colour, this section wins. Every value is a token in `src/theme/tokens.ts`.

**Text and icons**
- Primary text `#0f0f0f` (`color.obsidian`, `color.brandBlack`). Secondary and quieter text `rgba(15,15,15,0.5)` (`color.charcoal`, `color.slate`); there is one grey, not two.
- Icons on a grey tile are `#444444` (`color.iconInk`). Red stays for destructive things only (Delete trip, Delete account, errors). A delete row has a red title, subtext and icon on a red 50 circle (`tint.danger`).

**Buttons** (`Button`)
- All buttons are pills (`radius.pill`). Primary: black gradient (`#4f4f4f`, `#262626` at 50%, `#000000`, no shadow), white label, 52 tall when large. Held: the same gloss a shade darker (`#404040`, `#1c1c1c`, `#000000`). Secondary and secondary-neutral: white fill, 1px `#e8e8e8` border (`color.outline`), `#0f0f0f` label; held `#ececec`. Disabled: Button Grey fill, grey label. Destructive: white fill, red border and label. Tertiary: no fill, underlined `#0f0f0f` label.
- Round icon buttons on pages and sheets (back, close, history, options, mic): white circles with a 1px `#e8e8e8` outline (`iconButtonFill`). Over photos and maps they are frosted glass; add and edit are glossy black; delete is red. Icon tiles that are not buttons stay `#f4f4f4` circles with a `#444444` icon (`color.softGrey`).

**Inputs** (`TextField`, date, time, place, amount, and the Paid by / Split with pickers)
- Label above, then a white box: 16px radius, 1px `#d0d0d0` border (`color.inputBorder`), 48 tall, 16pt value text. Focus is a 3px `#0f0f0f` border; errors are 3px red with a message. A picker row is the same box with the value and a chevron, never a label inside the box.
- The big amount input is only for the main Amount. Per-person fields in a split are ordinary inputs on the same row as the person's name, with the percent sign after the number. When a split adds up, nothing is shown; only what is left or over is.

**Choices**
- Chips (`Chip`): 32pt pills. Selected is the glossy black fill with a white label; unselected white with a 1pt `color.outline` border and an Obsidian label. A plain status tag (`Badge` info) is the same white outlined pill. Greys are neutral, never green-tinted. The touch area is taller than the pill.
- Checkboxes and radios: chosen is a black fill with a white tick or dot; unchosen is a grey outline.
- Calendar: the selected day or range is `#444444` with white numbers; weeks start on Sunday.

**Surfaces**
- Pages are plain white: the coloured header gradients are gone. Sheets and dialogs sit on `Scrim`: the screen blurred (intensity 30) and dimmed with `rgba(0,0,0,0.25)` (`color.scrim`); only dimmed with Reduce Transparency.
- Bottom sheets: content is 20pt from the edges, list rows use `SheetRows` so their icons line up with the title, and the bottom space is only the home-indicator area (capped at 34pt).
- Avatars: `#f4f4f4` circle, `#444444` initials.

**Trip cards and colours**
- Six card colours, stored on every trip as an index 0 to 5 and given when the trip is created, in turn per owner: `#ffd3bc`, `#dee9fe`, `#ffe4b7`, `#cae6a0`, `#cdeef3`, `#ffd688` (`CARD_COLORS`). It is automatic; there is no picker.
- Home and the Completed trips cards: photo, a date pill (the card colour darkened about 10%), the trip name on a tilted `#0f0f0f` tag (wrapped lines merge into one shape, two lines at most), and the place. Completed cards add a faint arrival stamp (top right) and departure stamp (bottom left), each cut off by the card's edge.
- Trip page: the trip's colour is a band behind the header. The navigation row stays pinned on the band, the details fold away under it as you scroll, and "Plans" tucks away so only the day chips stay pinned. Plan cards are `#f4f4f4`; a map preview sits 8pt in from the card's left, right and bottom.

**Stamps:** ten shapes (rectangle, oval, circle, hexagon, cut-corner, octagon, stadium, arch, ticket, triangle) and ten frame styles (solid, dashed, bold, triple, banner, dotted, beaded, dash-dot, stencil, offset), chosen from the trip so a stamp always looks the same.

**Brand:** the wordmark is the handwritten "along" with its line running in and out, `#0f0f0f` on white in the app. The icon is the handwritten wordmark in white on `#0f0f0f` with a soft blue glow in one corner. The splash is the handwritten wordmark in white on `#0f0f0f`, standing out in 3D on blue sides: it is written left to right, then zooms through the "o" into the app.

## Tokens — Colors

Every colour is a token in `src/theme/tokens.ts`; screens never hard-code a hex. Tokens that no screen used have been removed (Bright Green as a button colour, Spruce, Soft Grey, Fog, Control, the secondary fill, and the bright and dark secondary palette except the two badge tints and Dark Gold).

### Text, icons and surfaces

| Name | Value | Token | Role |
|------|-------|-------|------|
| Brand Black | `#0f0f0f` | `color.brandBlack`, `color.obsidian` | Primary text, headings, primary buttons, the wordmark, focus borders, chosen checkboxes and radios, switch track when on |
| Charcoal | `rgba(15,15,15,0.5)` | `color.charcoal`, `color.slate` | Secondary text and anything quieter. One grey, not two |
| Icon Ink | `#444444` | `color.iconInk`, `color.dateFill` | Icons on grey tiles and initials in avatars, the selected chip and the selected calendar day |
| Pebble | `#868685` | `color.pebble` | Placeholders and disabled labels. Not for body text |
| Paper | `#ffffff` | `color.paper` | Screen canvas, inputs, sheets, dialogs |
| Soft Grey | `#f4f4f4` | `color.softGrey` | Icon tiles, close buttons, avatars, plan cards, the unselected chip (at 85%), summary cards |
| Button Grey | `#f2f2f2` | `color.buttonGrey` | Secondary and disabled button fill |
| Input Border | `#d0d0d0` | `color.inputBorder` | 1px border of input fields and the switch track when off |
| Border Neutral | `rgba(14,15,12,0.12)` | `color.borderNeutral` | Hairlines: lists, dividers, round outline buttons |
| Neutral Wash | `rgba(22,51,0,0.08)` | `color.neutralWash` | Neutral alert and card backgrounds, tracks (flattened: `color.neutralSolid` `#ecefeb` where surfaces overlap) |
| Scrim | `rgba(0,0,0,0.25)` | `color.scrim` | The neutral dim behind every sheet and dialog |
| Snackbar | `#282828` | `color.snackbar` | Toast background, with white text |
| Forest Ink | `#002f14` | `color.forestInk` | Legacy brand dark, now only in a few details; new work uses Brand Black |
| Signal Blue | `#1948a3` | `color.signalBlue` | Supporting accent for links and map moments |

### Status

| Name | Value | Token | Role |
|------|-------|-------|------|
| Alarm Red | `#de1135` | `color.alarmRed` | Errors and destructive actions only, always with an icon and words. Never decorative, never a money-sign colour |
| Positive | `#166c3b` | `color.positive` | Success icon and notices |
| Warning | `#f6bc2f` | `color.warning` | Warning icon; the glyph on it is dark |
| Dark Gold | `#392300` | `color.darkGold` | Label text on the warning badge |

Badge fills (`tint.*`): the 100 shade of red (error), green (success), yellow (warning) and teal (neutral).

### Interaction fills

| Token | Hover | Pressed |
|-------|-------|---------|
| Primary (gradient, not a flat token) | `#5e5e5e` → `#333333` → `#0f0f0f` | `#404040` → `#1c1c1c` → `#000000` |
| `buttonState.secondary` (and secondary-neutral) | `#f4f4f4` | `#ececec` |
| `buttonState.destructive` | `#bb032a` | `#950f22` |
| `buttonState.tertiary` | `#f4f4f4` | `#e8e8e8` |
| `rowState` (list rows) | `#f4f4f4` | `#ececec` |

The primary gradients live in `src/components/Buttons.tsx`: `glossFill` and `glossPressed` give the same black to round buttons (the trip's +, a plan's edit button, the recording mic). Never fade a black button with opacity to show a press.

Hover only shows with a pointer (iPad, Android with a mouse, web); a finger only ever presses. A pressed button also dips a little, a pressed row only fills.

### Trip card colours

Six, stored on every trip as an index 0 to 5 (`CARD_COLORS` in `src/domain/trip.ts`): `#ffd3bc`, `#dee9fe`, `#ffe4b7`, `#cae6a0`, `#cdeef3`, `#ffd688`. A date pill uses the card colour darkened by about 10% (`mix(card, "#000000", 0.105)`), and gradients are drawn as thin strips with `mix(a, b, t)`.

### Palette ramps

Ten hues, 900 (darkest) to 50 (palest): `palette` in `src/theme/tokens.ts`. Every non-neutral colour in the app is one of these; neutrals are listed separately. Passport covers, stamps' gold and other printed art, and other companies' logos, keep their own colours.

| Hue | 900 | 800 | 700 | 600 | 500 | 400 | 300 | 200 | 100 | 50 |
|---|---|---|---|---|---|---|---|---|---|---|
| magenta | #50003f | #891869 | #a91a90 | #ca26a5 | #e142bc | #f877d2 | #fface5 | #ffcef2 | #fedff3 | #feeff9 |
| purple | #3a1659 | #633495 | #7c3ec3 | #944de7 | #a964f7 | #c490f9 | #ddb9ff | #ebd5ff | #f2e3ff | #f9f1ff |
| blue | #002661 | #1948a3 | #175bcc | #266ef1 | #068bee | #6daafb | #a9c9ff | #cddeff | #dee9fe | #eff4fe |
| teal | #002d33 | #1a535a | #016974 | #007f8c | #0095a4 | #01b8ca | #77d5e3 | #b0e7ef | #cdeef3 | #e2f8fb |
| green | #002f14 | #0d572d | #166c3b | #0e8345 | #009a51 | #06c167 | #7fd99a | #b1eac2 | #d3efda | #eaf6ed |
| lime | #1b2d00 | #365310 | #3f6900 | #4f7f06 | #5b9500 | #77b71c | #a6d467 | #cae6a0 | #deeec6 | #eef6e3 |
| yellow | #392300 | #6b4100 | #845201 | #9f6402 | #b97502 | #d79900 | #f6bc2f | #ffd688 | #fbe5b6 | #fdf2dc |
| amber | #3e2000 | #6b4100 | #904a07 | #a95f03 | #c46e00 | #df9500 | #ffb749 | #ffc67c | #ffe4b7 | #fff1e1 |
| orange | #461a00 | #823006 | #a33b04 | #c54600 | #e65300 | #fc823a | #ffb48c | #ffd3bc | #fee2d4 | #fff0e9 |
| red | #520810 | #950f22 | #bb032a | #de1135 | #f83446 | #fc7f79 | #ffb2ab | #ffd2cd | #ffe1de | #fff0ee |

### Figma colour variables (source of truth)
Neutrals are imported from the Wise UI Kit "colours" page and hues come from the palette ramps. `src/theme/tokens.ts` exports them as `product`, and `src/theme/tokens.test.ts` fails if any value drifts.

| Group | Figma variable | Value |
|-------|----------------|-------|
| Product content | `primary` `secondary` `tertiary` | `#0f0f0f` `rgba(15,15,15,0.5)` `rgba(15,15,15,0.5)` |
| Product interactive | `secondary` | `#868685` |
| Product background | `screen` `neutral` | `#ffffff` `#002f1414` |
| Product border | `neutral` | `#0e0f0c1f` |
| Product sentiment | `negative` `positive` `warning` | `#de1135` `#166c3b` `#f6bc2f` |

### Contrast (approximate)

| Pair | Ratio | Use |
|------|-------|-----|
| Brand Black on Paper | 15.9:1 | Body text and headings |
| White on Brand Black | 15.9:1 | Primary button label, toast |
| Charcoal on Paper | 5.4:1 | Secondary text (passes AA) |
| Charcoal on Soft Grey | 4.9:1 | Secondary text on cards (passes AA) |
| Icon Ink on Soft Grey | 8.9:1 | Icons and initials on tiles |
| White on Icon Ink | 9.7:1 | Selected chip and calendar day |
| Alarm Red on Paper | 5.4:1 | Error text |
| Pebble on Paper | 3.6:1 | Placeholders and disabled only |
| Input Border on Paper | 1.5:1 | A hairline, never carrying meaning on its own |

## Tokens — Typography

### Geist Sans — the only family. Contrast comes from size and tracking, not weight: Medium speaks, Light whispers. · `font.*`
- **Weights:** Light 300, Regular 400, Medium 500 only. No SemiBold, Bold, or Black anywhere. Geist Sans is free and open source (SIL Open Font License). The `.ttf` files are bundled from `assets/fonts/`, since a device cannot read fonts installed on the developer's Mac
- **Sizes:** 12, 14, 16, 18, 20, 24, 28, 32, 40, 56
- **Line height:** 1.0 to 1.5 in general; never below 0.95, even on display, so ascenders survive Dynamic Type
- **Letter spacing:** -2% of the font size at every size (`track(fontSize)` in `src/theme/tokens.ts`), including body and captions. Only stamps and all-caps hero text track wider
- **Numerals:** amounts use `fontVariant: ['tabular-nums']`; Geist Sans ships tabular figures
- **Role:** Medium for display, headings, amounts, labels, buttons, and tabs; Regular for body and captions; Light reserved for large decorative numerals only (never body text). Hierarchy comes from size and tracking

**React Native rules**

- Load with `expo-font` and hold the splash screen until the fonts are ready. Never show a system-font flash.
- Register each weight as its own family name (`GeistSans-Light`, `-Regular`, `-Medium`, matching the font files). Never combine a custom `fontFamily` with `fontWeight`; Android does not resolve it reliably.
- No italics.
- Bundle the static `.ttf` files (Geist ships a variable font, but a fixed instance per weight is more reliable across Android devices) and keep them out of any location outside the app bundle.

### Type Scale

| Role | Weight | Size | Line Height | Letter Spacing | Token |
|------|--------|------|-------------|----------------|-------|
| micro | Medium | 12 | 16 | -0.24 | `type.micro` |
| caption | Regular | 14 | 20 | -0.28 | `type.caption` |
| body | Regular | 16 | 24 | -0.32 | `type.body` |
| body-lg | Regular | 18 | 26 | -0.36 | `type.bodyLg` |
| label | Medium | 16 | 20 | -0.32 | `type.label` |
| label-sm | Medium | 14 | 20 | -0.28 | `type.labelSm` |
| title | Medium | 20 | 26 | -0.4 | `type.title` |
| heading-sm | Medium | 24 | 28 | -0.48 | `type.headingSm` |
| heading | Medium | 28 | 32 | -0.56 | `type.heading` |
| heading-lg | Medium | 32 | 32 | -0.64 | `type.headingLg` |
| display | Medium | 56 | 54 | -1.12 | `type.display` |
| amount | Medium | 18 | 24 | -0.36 | `type.amount` |
| amount-xl | Medium | 40 | 44 | -0.8 | `type.amountXl` |

Letter spacing is in points. Dynamic Type stays on: body and caption scale up to 1.4x, buttons and labels to 1.3x, display, heading-lg, and amount-xl to 1.15x (`maxFontSizeMultiplier`). Containers use `minHeight`, never a fixed height around text.

## Tokens — Spacing & Shapes

**Base unit:** 4

**Density:** comfortable

### Spacing Scale

| Name | Value | Token |
|------|-------|-------|
| 4 | 4 | `space.s4` |
| 8 | 8 | `space.s8` |
| 12 | 12 | `space.s12` |
| 16 | 16 | `space.s16` |
| 20 | 20 | `space.s20` |
| 24 | 24 | `space.s24` |
| 32 | 32 | `space.s32` |
| 40 | 40 | `space.s40` |
| 48 | 48 | `space.s48` |
| 64 | 64 | `space.s64` |

### Border Radius

| Element | Value |
|---------|-------|
| buttons | 9999 |
| tags | 9999 |
| navSegments | 9999 |
| avatars and image masks | 9999 |
| inputs | 12 |
| cards | 16 |
| largeCards and sheets (top corners) | 28 |

### Layout

- **Screen padding:** 20 on both sides
- **Section gap:** 32
- **Card padding:** 20 (24 on dark cards)
- **Element gap:** 8 to 12
- **Touch targets:** at least 44 on iOS and 48 on Android; extend small controls with `hitSlop`
- **Safe areas:** every screen respects insets; bottom actions sit above the home indicator
- **Larger screens:** center content at a 600 maximum width

## Components

### Buttons
**Role:** Every action. One component (`Button` in `src/components/Buttons.tsx`), imported from the Figma "buttons" page: five types, three sizes, active and disabled, always a 9999-radius pill.

| Type | Fill | Label | Use |
|------|------|-------|-----|
| primary | Glossy black gradient | White | The one "do this next" action. One per screen. No shadow |
| secondary | Paper, 1px `color.outline` | Brand Black | A second action that should not compete with primary |
| secondary neutral | Paper, 1px `color.outline` | Brand Black | Quiet actions; also a primary that is not ready yet |
| destructive | Alarm Red fill | White | Delete and other destructive actions only |
| tertiary | none | Brand Black, underlined | Low-weight inline action |

| Size | Height | Padding | Label |
|------|--------|---------|-------|
| large | 52, fills the width | 14 vertical, 24 horizontal | 16/24 |
| medium | 44 (48 on Android) | 10 vertical, 16 horizontal | 16/24 |
| small | 30 | 4 vertical, 12 horizontal | 14/22 |

- **Labels:** the design system uses Inter SemiBold; we use Geist Medium, the closest weight we ship (`type.buttonLarge`, `type.buttonSmall`).
- **Disabled:** primary, secondary and secondary neutral fall back to Button Grey with a Pebble label. Destructive keeps its outline in the faint border colour. Tertiary fades to the faint border colour.
- **Touch targets:** small and medium buttons keep a 44pt (48dp) touch area through `hitSlop`; the visible pill stays the size above.
- **Focus:** a 2px Brand Black ring, 2px outside the pill, shown for keyboard focus. It is an overlay, so it never moves the layout.
- **Busy:** the label is replaced by a spinner and taps are ignored; the accessible name stays.
- **Existing names:** `PrimaryButton` is primary large, `OutlinedButton` is secondary large, `TextButton` is tertiary medium.
- **Not built yet:** icon buttons (44 and 24), the labelled quick-action button with text underneath, and the helper-text variant.

### Date Picker
**Role:** Choose a date from a calendar. `Calendar` (`src/components/Calendar.tsx`) is the design system's date picker, and `DateField` opens it from a form field over the `Scrim`.

White card, `radius.small` (10), 16 vertical padding, `shadow.itemLight` (offset 0/6, blur 20, black at 8%). Header row (56 tall): a 48pt previous arrow, the month and year in `type.buttonLarge` Obsidian, a 48pt next arrow, arrows in Forest Ink. Week row Mon to Sun (weeks start on Monday). Days are 36pt circles (radius 32) with 24 horizontal padding and 6 vertical gap.

- **Weekdays:** semibold-weight Obsidian. **Weekends:** regular-weight Charcoal.
- **Selected:** Forest Ink circle with a Bright Green number.
- **Unavailable:** dimmed and not pressable (used for an end date before the start date).
- **Accessibility:** every day is a button labelled with its full date ("Friday 18 November 2022") and selected or disabled state; the week row is decorative. Days keep a 44pt touch area through hit slop.
- **Values:** ISO (`YYYY-MM-DD`) inside, `DD-MM-YYYY` on screen. The time field still uses the platform's native picker.

### Alert
**Role:** An important message about the current task, in the context of a screen. `Alert` in `src/components/Alert.tsx`, from the Figma "alerts" page.

Every alert is a solid banner: radius 10, 16 padding, a 22pt icon, a 14/22 semibold headline over a 14/22 message, then a close button or an action pill.

| Kind | Fill | Ink | Action pill | Icon |
|------|------|-----|-------------|------|
| negative, critical | red 600 | white | red 700 | a picture of what went wrong, else a filled "!" disc |
| warning | yellow 300 | Obsidian | yellow 200 | filled triangle |
| neutral | blue 600 | white | blue 700 | filled "i" disc |
| positive | green 600 | white | green 700 | filled check disc |

- **Closing:** a plain error floats over the screen (in the page for a load or a typed check), closes itself after 5 seconds with a line running out along the bottom, and has a close button. A critical banner has neither.
- **Announcing:** negative, warning and critical are announced as alerts; neutral and positive are quiet notices.
- **In use:** load and form errors are negative pills; a queued expense the server refused is a critical banner with Discard.

### Avatar
**Role:** Represents a person (or an object) at a glance. `Avatar` and `AvatarGroup` in `src/components/Avatar.tsx`, from the Figma "avatar" page.

- **Types:** text (initials in Forest Ink, medium weight, on the Neutral Wash), photo, and icon (outlined circle with the icon inside).
- **Sizes:** 16, 24, 32, 40, 48, 56, 72. The 16pt size is a plain circle; initials start at 24. Initials are about 40% of the circle.
- **Selected:** 2px Forest Ink ring and a green check badge at the bottom right. Announced as "selected", never colour alone.
- **Badge:** a small Bright Green circle at the bottom right with a 2px white edge. **Notification:** a red dot at the top right, announced as "has a notification".
- **Group:** `AvatarGroup` overlaps avatars by 20% with a white 2px edge and folds the rest into a "+N" circle.
- **Guests:** the same size and spacing as everyone, with a dashed 1.5px Slate ring (a rule of this app, on top of the design system) and a "guest" announcement.
- **Not built yet:** flag avatars and the diagonal double avatar.

### Screen Header
**Role:** Names the screen and holds its actions.

Left-aligned large title in `heading` type (Forest Ink or Obsidian) that collapses to a 20 Medium title on scroll, using the native large-title behavior. Back and action icons sit in 44 circular targets. A trip header adds the cover image in a 28-radius mask, the trip name, and dates in `caption` Slate.

### Trip Bottom Bar
**Role:** Navigation inside a trip (`src/components/TripTabBar.tsx`). Home has no bar.

A white pill with a 1px outline and a light shadow, holding Trip, Expenses and Activity (25pt icon over an 11pt label; the selected tab has a Soft Grey pill that slides, black ink and a semibold label), with a round 64pt glossy black "+" beside it at the same height. A white fade sits behind it so the page scrolls under. The "+" opens "Add to trip": itinerary item, places to visit, guest, expense.

### Segmented Control
**Role:** Switch between two or three views of one screen (Transactions and Balances).

Soft Grey pill track with 4pt padding; the selected segment is a white pill that slides, with an Obsidian label. Unselected labels are Charcoal. 44 tall.

### Display Headline
**Role:** The brand's voice, used on the welcome screen, trip header, and celebration moments.

`display` or `heading-lg` in Medium, tight tracking. Obsidian or Forest Ink on light, Bright Green on dark. Sentence case by default; all caps only for hero moments and stamp text.

### Value Row
**Role:** Icon, heading, and one supporting line, stacked in a list on the welcome screen and in empty states.

24 icon in a Forest Ink stroke on the left, 12 gap, title in Medium 18, supporting line in `body` Slate. 20 gap between rows.

### Participant Avatar Item
**Role:** One person in a grid or row, used in the participant picker and the People screen.

56 circular avatar (photo, or initials in Medium 18 Forest Ink on Soft Grey), name below in `labelSm`, one line, truncated. Guests use a dashed 1.5px Slate ring and a Guest tag, and are never second-class in size or spacing. Selected: 2px Forest Ink ring plus a 20 Bright Green check badge with a 1px Forest Ink border. Grid of four columns with 16 gaps.

### Expense Total
**Role:** The top of the Expenses tab: the trip's total and where I stand, once.

A four-colour card (blue fill, blue 200 and 300 for the label and pattern, white text, a black ribbon, 32 by 72 with a notched end and a 3pt blue 300 border, hanging from the top right) shaped like a payment card (85.6 x 54, `blueCardFill`: blue 600 to 800 diagonally, `radius.card`, 24 padding), with no chip: the along wordmark large and faint (blue 300, 18%) behind everything, wavy rings spreading from the top right corner in the same blue at the same strength (`CardPattern`), the trip name across the top, "Total spent" with the amount in display type and tabular numerals, then my balance in plain words. No texture, category bar or legend. Each day is a semibold heading over an outlined card of its expenses; balance cards are outlined the same way. "Export expenses" is a share glyph at the right of the header, shown once there is something to export. Category circles are a pale wash of the category colour with the icon in its darker shade (`categoryColors`). The expense detail screen uses the same outlined cards: the total, paid by and added by, the bill items, and the split.

### Balances
**Role:** Who pays whom, and each person's position (`src/components/BalancesView.tsx`).

First "Who owes whom": one row per payment (payer's avatar, "Ben owes you", amount), mine first; a chevron and tap record it where I am allowed. Then "Everyone's totals": one Soft Grey card per person with their status ("Owes", "Gets back", "Settled up"). Paid, share and recorded payments show only after tapping the card.

### List Row (expense, itinerary item)
**Role:** The repeating unit of the Expenses and Itinerary screens.

16 vertical and 20 horizontal padding, hairline separators. Expense: 40 circular category icon on Soft Grey, title in `label`, subtitle in `caption` Slate ("Paid by Rahul, 4 people"), amount right-aligned in `amount` with tabular numerals. Itinerary item: time in `labelSm` Slate, title in `label`, location line in `caption`, optional 56 map preview in a 12-radius mask.

### Currency Selector Pill
**Role:** Currency picker with a "Change" action, on a form or inside a dark card.

Paper pill, 8 vertical padding. Left: 24 circular chip on Soft Grey with the currency symbol, then the code in Medium 16 Charcoal. Right: small outlined "Change" pill with `hitSlop`.

### Amount Input
**Role:** Fast expense entry: the amount is the hero of the screen.

Centered `amount-xl` numerals in Forest Ink, currency symbol beside it in Slate Medium 24, numeric keypad, formatting driven by the currency's minor-unit exponent. Title, payer, and participants sit below in standard inputs and rows.

### Add Expense Form
**Role:** Log an expense in as few steps as possible (`app/trip/[id]/add-expense.tsx`).

Close and title on one row; on a new expense "Scan bill" floats bottom centre above the footer, a white pill with a camera icon, no border, lifted by a wide faint shadow (`shadow.floating`), hidden while the keyboard is open. Then the amount (focused on open) and "What was it for?". Then one bordered card of three rows, each showing its default: Paid by (You), Date (today or the trip day) and Split (Everyone, with the amount each). Paid by and Date open a sheet; Split opens in place with the four methods. One "Add expense" button at the bottom.

### Input Field
**Role:** Text fields for titles, notes, and search.

12 radius, 52 tall, 16 horizontal padding, `body` type, 1.5px Pebble border. Label above in `labelSm` Slate; placeholder in Pebble is always accompanied by that label. Focus: border turns Forest Ink, no glow. Error: Alarm Red border and a message below with an icon in `caption`.

### Badge / Tag
**Role:** Small status and category labels.

9999 radius, 6 vertical and 12 horizontal padding, `micro` type. Soft Grey fill with Forest Ink text, or Forest Ink fill with Bright Green text. Guest tag: Paper fill, 1px dashed Slate border, Slate text. Badges carry no icon: the word carries the meaning (`src/components/Badge.tsx`: tinted pill, 12 horizontal padding, Medium 14).

### Bottom Sheet
**Role:** Participant picker, split configuration, and other focused tasks.

Paper, 28 top radius, 24 padding, the `Grabber`, and the `Scrim`. Primary action in a full-width bar pinned above the inset.

## Interaction States

| State | Treatment |
|-------|-----------|
| Pressed | Black buttons keep their gloss a shade darker; other buttons fill (`buttonState`); all and dip to 0.98 in 120 ms; rows fill (`rowState.pressed`) and do not shrink. With Reduce Motion on there is no dip |
| Hover | Only with a pointer (iPad, Android mouse, web): the same fills, one step lighter (`buttonState`, `rowState.hover`) |
| Disabled | Button Grey fill, Pebble label, no border; still meets the touch target; no pressed or hover fill |
| Focused (input) | 3px Brand Black border, no layout shift |
| Selected | Chip `#444444` with a white label; radio and checkbox black fill with a white dot or tick; never colour alone |
| Loading (button) | Label replaced by a small spinner, width unchanged |
| Error | A solid `color.alarmRed` banner: a white square with an icon for the kind of problem, what failed in bold, white text. A failed action floats at the top with a close button and a line that runs out over 5 seconds; a failed load stays in the page with Retry; a check on what was typed sits in the page and closes after 5 seconds. Warnings are the same in `color.warning` with dark text. For one field: a 3px red input border or red message under it |

**Dialogs** (`Dialog`) move like sheets: a spring up from the bottom edge, a scrim that fades with the card's position, and the card can be grabbed at any moment: drag it down to dismiss (a flick carries on out). With Reduce Motion it fades. The trip's third tab is **Activity**; Home's clock icon for finished trips is "Trip history".

**Icons** come from `src/icons.ts`, never from `lucide-react-native` directly: the package's main file loads all ~1900 icons at startup. Add the icon to that file first.

**Pinned back button:** pages with a scrolling body keep the back button fixed at the top (`PinnedBack` in `src/components/PinnedBack.tsx`); only the content moves, including on a pull to refresh. The row behind the button turns solid once content scrolls up under it. The trip pages do the same with their coloured band, which also shows above the page while pulling.

**Haptics** tick once under the finger for a different chip, a radio, a checkbox or a switch; success and warning tick on save, delete and failure. Never on scroll, never the only feedback.

**Motion**: all durations, springs and easings live in `src/theme/motion.ts`. A sheet opens and closes with a settle (no bounce); only a flick earns the bouncier spring. Toasts are snackbars at the top, full width less 12pt, on `color.snackbar` (`#282828`) with radius 12, 56 minimum height, 16/24 text and a wide soft shadow: a white disc with a check (a cross when something failed), the message, and Undo on the right when there is one. They fade in 150 ms, hold 2.2 s (5 s with Undo) and fade out. The glint on the Start new trip button plays twice, the passport cover's three times, and only while the screen is in front. Animate only transform and opacity, never tween money, and honour Reduce Motion everywhere (crossfade or instant change instead of movement). The rest follows the animation rules in CLAUDE.md.

## Do's and Don'ts

### Do
- Set display headlines in Medium at 32 to 56 with -0.03em to -0.035em tracking. Size and tight tracking are the signature; never reach for a heavier weight.
- Use Bright Green for the primary action fill, the active tab or segment, and the current selection. One Bright Green primary action per screen.
- Always put Forest Ink on Bright Green. On light surfaces give a Bright Green fill a 1px Forest Ink border.
- Default to a 9999 radius for buttons, tags, avatars, and segments; 16 for cards, 12 for inputs, 28 for large cards and sheets.
- Use Forest Ink for text and dark surfaces, not pure black.
- Track tightly at large sizes and neutrally at 16 and below.
- Pair one filled primary button with an underlined text link as the secondary action, never two filled buttons side by side.
- Invert a card to Forest Ink to create rhythm; Bright Green text on dark green is the built-in emphasis.
- Show amounts with tabular numerals and a word or sign ("You owe Rahul ₹800"), never color alone.
- Keep touch targets at 44 on iOS and 48 on Android, and let text grow with Dynamic Type.

### Don't
- Don't use Charcoal for display headlines; use Obsidian or Forest Ink.
- Don't add gradients or blurs beyond the glossy black buttons and the legibility shades and glass chips over photos. Shadows are for floating elements only (sheets, modals, photo cards); everything else uses hairlines.
- Don't use Bright Green as text, icon, or thin stroke on a light background.
- Don't use corners below 8 on buttons, tags, or segments.
- Don't set headlines above 28 in Regular or Medium.
- Don't use #000000 for body text, and don't use Pebble for body or secondary text.
- Don't pair a custom `fontFamily` with `fontWeight`, and don't fall back to the system font mid-app.
- Don't use Alarm Red decoratively or to signal who owes whom.

## Surfaces

| Level | Name | Value | Purpose |
|-------|------|-------|---------|
| 0 | Paper | `#ffffff` | Screen canvas, inputs, sheets, the default background |
| 1 | Soft Grey | `#f4f4f4` | Cards, tiles, plan cards, summary cards |
| 2 | Button Grey | `#f2f2f2` | Secondary button fill |
| 3 | Brand Black | `#0f0f0f` | Primary button, name tags, toast (at 85%) |
| 4 | Trip colour | one of the six card colours | The band behind a trip's header, its card on Home and History |

## Elevation

Flat by design. Use a hairline for containment and a shadow only when an element floats above content. React Native has one shadow layer, and `shadowRadius` is about half the CSS blur.

- **Cards and icon containers:** hairline `borderWidth: 1`, `borderColor: rgba(14, 15, 12, 0.12)`
- **Floating (tab bar over content):** `shadow.lg`, offset 6, radius 10, opacity 0.08, Android elevation 4
- **Sheets and modals:** `shadow.xl`, offset 10, radius 16, opacity 0.15, Android elevation 10
- **Input focus:** 1.5px Forest Ink border, no shadow

## Imagery

The group's own photography is the hero: cover photos and memories fill headers and cards in rounded masks (28 for cards, full circles for avatars), high-key and casual. Illustration is rare and flat, drawn in Forest Ink and Bright Green only, and reserved for empty states. The collectible motif is the passport stamp: a rounded or circular Forest Ink double-ring stamp holding the destination in Black caps, the dates in Medium, and a Bright Green dot, set at a slight fixed tilt. It should feel like something you want to keep, not a generic achievement badge. No stock patterns and no abstract decoration.

## Layout

One centered column on a 20 screen padding with 32 between sections. Welcome pattern: a large Medium headline top-left, a photo or illustration breaking the lower edge, a full-width primary pill pinned above the bottom inset with a text link beneath it. Section rhythm alternates Paper, a Fog or Soft Grey band, and a Forest Ink card. Navigation is the two-tab bottom bar globally and the segmented control inside a trip. The Quick Add pill floats bottom-right on trip screens. Lists are full-bleed rows with hairline separators; forms are single-column with one field per row.

## Agent Prompt Guide

Quick Color Reference
- text: `color.brandBlack` for primary text and headings, `color.charcoal` for secondary
- background: `color.paper` canvas, `color.softGrey` cards and tiles
- border: `color.inputBorder` for inputs, `color.borderNeutral` for hairlines, `color.brandBlack` for focus
- primary action: `color.brandBlack` fill with a white label
- error: `color.paper` with a `color.outline` border, `color.alarmRed` icon, `color.brandBlack` text

Example Component Prompts

1. Primary button: the shared `Button`, a 52 tall pill with the glossy black gradient and a white `type.buttonLarge` label; held, the gradient goes a shade darker.

2. Chip: the shared `Chip`, 32 tall pill; selected glossy black with a white label, unselected white with a `color.outline` border.

3. Participant avatar item: a circular avatar (photo, or initials in `color.iconInk` on `color.softGrey`), name below in `type.fieldMessage`, one line. Guest: dashed 1.5px `color.slate` ring plus a Guest tag.

4. Trip header: the trip's card colour as a band, the cover photo with a white ring, a date pill, the name on a tilted `color.brandBlack` tag, the place, then the avatars. The back button stays pinned on the band.

5. List row: 40 circular icon tile (`color.softGrey`, `color.iconInk` glyph), title `type.label`, subtitle `type.fieldMessage` in `color.charcoal`, a chevron. Pressed fills with `rowState.pressed`; the row does not shrink.

## Similar Brands

- **Revolut** — Same dual-color strategy: a deep brand color as the dominant surface and text, one bright accent for actions and highlights, pill buttons, large confident headlines.
- **Monzo** — A single bright accent on a neutral canvas, pill-shaped interactive elements, friendly rounded geometry, and copy that speaks directly to the user.
- **Cash App** — High-contrast near-black on white with one vivid accent and oversized bold headlines as the main brand expression.
- **N26** — Flat surfaces, hairlines instead of shadows, generous white space, and one saturated accent driving all interactive emphasis.

These are reference points for tone, not templates.

## Quick Start

Keep every value in one module, `src/theme/tokens.ts`, and import from it. No hard-coded colors, sizes, or radii in screens.

```ts
export const color = {
  brandBlack: '#0f0f0f', obsidian: '#0f0f0f',
  charcoal: 'rgba(15,15,15,0.5)', slate: 'rgba(15,15,15,0.5)',
  iconInk: '#444444', dateFill: '#444444',
  pebble: '#868685', paper: '#ffffff',
  softGrey: '#f4f4f4', buttonGrey: '#f2f2f2', inputBorder: '#d0d0d0',
  cream: '#f8f4ed', alarmRed: '#de1135', positive: '#166c3b', warning: '#f6bc2f',
  neutralWash: 'rgba(22, 51, 0, 0.08)', borderNeutral: 'rgba(14, 15, 12, 0.12)',
  scrim: 'rgba(0, 0, 0, 0.25)', toast: 'rgba(0, 0, 0, 0.85)',
} as const;

// One family name per weight; never combine with fontWeight.
export const font = {
  light: 'GeistSans-Light',
  regular: 'GeistSans-Regular',
  medium: 'GeistSans-Medium',
} as const;

export const type = {
  micro:      { fontFamily: font.medium,  fontSize: 12, lineHeight: 16, letterSpacing: -0.24 },
  caption:    { fontFamily: font.regular, fontSize: 14, lineHeight: 20, letterSpacing: -0.28 },
  body:       { fontFamily: font.regular, fontSize: 16, lineHeight: 24, letterSpacing: -0.32 },
  bodyLg:     { fontFamily: font.regular, fontSize: 18, lineHeight: 26, letterSpacing: -0.36 },
  label:      { fontFamily: font.medium,  fontSize: 16, lineHeight: 20, letterSpacing: -0.32 },
  labelSm:    { fontFamily: font.medium,  fontSize: 14, lineHeight: 20, letterSpacing: -0.28 },
  title:      { fontFamily: font.medium,  fontSize: 20, lineHeight: 26, letterSpacing: -0.4 },
  headingSm:  { fontFamily: font.medium,  fontSize: 24, lineHeight: 28, letterSpacing: -0.48 },
  heading:    { fontFamily: font.medium,  fontSize: 28, lineHeight: 32, letterSpacing: -0.56 },
  headingLg:  { fontFamily: font.medium,  fontSize: 32, lineHeight: 32, letterSpacing: -0.64 },
  display:    { fontFamily: font.medium,  fontSize: 56, lineHeight: 54, letterSpacing: -1.12 },
  amount:     { fontFamily: font.medium,  fontSize: 18, lineHeight: 24, letterSpacing: -0.36,
                fontVariant: ['tabular-nums'] as const },
  amountXl:   { fontFamily: font.medium,  fontSize: 40, lineHeight: 44, letterSpacing: -0.8,
                fontVariant: ['tabular-nums'] as const },
} as const;

export const space = {
  s4: 4, s8: 8, s12: 12, s16: 16, s20: 20, s24: 24, s32: 32, s40: 40, s48: 48, s64: 64,
} as const;

export const radius = { input: 12, card: 16, large: 28, pill: 9999 } as const;

export const shadow = {
  hairline: { borderWidth: 1, borderColor: 'rgba(14, 15, 12, 0.12)' },
  lg: { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 10,
        shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  xl: { shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 16,
        shadowOffset: { width: 0, height: 10 }, elevation: 10 },
} as const;

export const layout = { screenPadding: 20, tabBarHeight: 64, contentMaxWidth: 600 } as const;
```

## Card

Source: Figma "Card" page (read from a screenshot, so values are approximate). Component: `src/components/Card.tsx`.

- Fill Neutral Wash, radius 16, padding 16, no visible border (a transparent 2px border keeps layout steady across states).
- Pressed: darker fill (Forest Green at 20%). Focused: 2px Forest Ink ring. Selected: 2px Forest Ink ring plus a Bright Green check badge top right.
- Not-yet-built Figma variants: large card with footer actions, currency card, dashed "add" card, illustration card.

## Divider

Source: Figma "Divider" page (screenshot, approximate). Component: `src/components/Divider.tsx`.

- Section divider: 4px Neutral Wash rule, full width of the container. Sub-section divider: 1px Border Neutral hairline, inset to match content.

## List item

Source: Figma "List item" page (screenshot, approximate). Component: `src/components/ListItem.tsx`.

- Row on Paper: leading Avatar, title (medium) with subtitle or overline (14/22 charcoal), one trailing control: none, chevron, edit, checkbox, radio, switch, or a small secondary button.
- Prompt variant adds an inline error message under the title. Inactive: dashed border on Neutral Wash ("Connect an account"). Disabled/cancelled: title and value in Slate.

## Modal

Source: Figma "Modal" page (screenshot, approximate). Component: `src/components/Dialog.tsx` (named Dialog to avoid clashing with React Native's Modal).

- Phone: an inset card floating 8pt above the bottom edge, radius 28, padding 24. Header with a 32px close circle at the right, bold subheader, body, optional content, one Bright Green primary button. Use BottomSheet for browsing/long content, Dialog for one interrupting message.

## Section header

Source: Figma "Section header" page (screenshot, approximate). Component: `src/components/SectionHeader.tsx`.

- Section: large title (24) with an optional underlined Forest Ink link on the right ("See all"). Group: small charcoal label over a 1px hairline.

## Segmented control

Source: Figma "Segmented control" page (screenshot, approximate). Component: `src/components/SegmentedControl.tsx`.

- 2-3 alike options in a full-pill Soft Grey track; the selected option is a white pill with a dark Medium label, the others a Charcoal label on the track. Segments are at least 44pt tall.

## Tab

Source: Figma "Tab" page (screenshot, approximate). Component: `src/components/Tabs.tsx`.

- Underlined text tabs over a 1px hairline. Selected: Medium Forest Ink text and a 2px Forest Ink underline. Unselected: Regular Slate text. At least 44pt tall. Use SegmentedControl to choose between options, Tabs to switch sections.

## Upload

Source: Figma "Upload" page (screenshot, approximate). Component: `src/components/UploadCard.tsx`.

- Centred Neutral Wash card, radius 32, padding 32: 56px white icon circle, title, hint with the size limit, one primary medium button. No drag and drop on phones.

## Home and navigation

There is no tab bar. Home (`app/index.tsx`) is the hub: the greeting and the avatar (profile, which holds the Travel Passport) on top; "Next up" with a history button beside it, the next trip as a large photo card, the others under "Planning" as two-up tiles; and one pinned "Start new trip" primary button. There is no notification centre or bell: a trip's news is in its Activity tab. Finished trips live in Trip history (`app/history.tsx`).

## Sign-in

Wordmark, a drifting strip of tilted photo cards (about 23.5% of screen height, 224 at most, with 24 below so their shadows are not clipped), the welcome title and one line, then Apple, Google, "or", Email and the terms line. Keep at least 24 between the welcome copy and the first button.

## Page header

`PinnedBack`: a plain back arrow (no circle) and at most one action on the right, then the page title large and bold (`type.pageTitle`) in the content. On scroll the row turns white and a small title fades in at the centre.

Every page uses it except Home and the trip page with the map. Slide-up screens and sheets have no cross: the large title sits under the `Grabber`.

Every sheet and slide-up screen has a `Grabber` at its top edge: 48 by 5, `color.softGreyDeep`, 8 from the top. It is the close button (label "Close", 96 by 44 touch area).

Profile: large title, then a raised white card (`shadow.floating`) with avatar, name and email on the left and Trips, Places and Member since on the right; the passport card; Country and Preferred currency as two raised cards side by side; then plain rows with 24pt line icons, with no dividers, headings or boxes.

## Empty states

Every empty screen is `EmptyState`: a 56pt black disc with a grey ring and the screen's icon, an 18 semibold headline, one or two 14/22 lines, and at most small grey pill buttons. No illustrations. Loading stays a skeleton: `color.skeleton` shapes with a soft white diagonal band (45°, 140 wide) sweeping left to right every 1.4 s; with Reduce Motion the shapes hold still.

## Empty itinerary

One line and one "Add a plan" button. Place suggestions live behind the "+" (Places to visit), not on the page.
