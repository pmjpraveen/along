# along — Moodboard Style Guide

Derived from the reference ad set (bold travel campaign: cut-out landmarks and objects wrapped in a ribbon, saturated gradients, one highlighted word per headline). It governs **expressive moments** only: splash, trip covers, passport, recap postcard, store screenshots, launch assets, marketing site. Everyday screens (lists, forms, expenses) stay on DESIGN.md. Where this guide disagrees with DESIGN.md or CLAUDE.md on tokens, type, or components, DESIGN.md wins.

## 1. Idea in one line
**Real places, cut out and wrapped in one ribbon, on a flat colour field, with one word picked out.** Playful, confident, travel-first. Never stock-photo clutter, never a dashboard.

## 2. Signature devices

| Device | What it is | Where we use it |
| --- | --- | --- |
| **Highlight word** | One word per headline sits in a thin-outlined white box in an accent colour (e.g. "soulful.", "spin.", "Dune"). | Splash line, recap headline, store captions, site hero. Max one per headline. |
| **Ribbon** | One continuous band that loops around the hero subject, passing in front and behind. Optional repeated text along it ("along ✦ along ✦"). | Trip cover, passport cover, recap card, launch video. Only ever one ribbon per composition. |
| **Cut-out hero** | A single subject (landmark, suitcase, camel, globe) with no background, centred or bleeding off an edge, soft ground shadow. | Trip cards from destination, empty states, store frames. |
| **Flat colour field** | Solid or one soft two-stop gradient behind the hero. No patterns, no textures. | Card and poster backgrounds. |
| **Tilted sticker tag** | Small luggage tag or label on the subject. | Guest tag, stamp, "settled" moment. |

## 3. Colour
One field colour per piece. Text is either Brand Black (`#222222`) or white, whichever passes AA on the field. Approximate values sampled from the references; map to the six trip card colours in `src/theme/tokens.ts` rather than adding new tokens.

Supplied palette (exact). Map these into `src/theme/tokens.ts` as the expressive set; DESIGN.md tokens still own functional screens.

| Hex | Name | Typical use |
| --- | --- | --- |
| `#640920` | Wine | Splash, passport, evening fields (text `#FFB389`) |
| `#FFB389` | Peach | Soft field, text on wine, ribbon on orange |
| `#D8470C` | Burnt orange | Highlight word on white, deep warm field |
| `#012A76` | Navy | Highlight word on light fields, night trips |
| `#D3F600` | Lime | Highlight/ribbon pop on dark fields only |
| `#490D1D` | Aubergine | Darkest field, recap back side |
| `#FFEB31` | Sun yellow | Ribbon and highlight on saturated fields |
| `#FF5813` | Tangerine | Hero warm field (gradient to Peach) |
| `#10C458` | Green | "Everyone is settled" field |
| `#20A5F5` | Sky | Beach and city field |
| `#FFFFFF` / `#222222` | White / Brand Black | Pages, text, primary button |

Text on Wine, Navy, Aubergine, Burnt orange, Green, Sky: white or Peach. Text on Peach, Lime, Sun yellow: Brand Black.

Rules: one field colour per composition; the ribbon never uses a colour that is not in the hero or the field; Alarm Red never appears; meaning is never colour alone.

## 4. Type
- **Family:** Geist Sans only (project rule). The references use a high-contrast serif; **do not copy it**. Get the same editorial feel from size and tracking: very large headline, tight tracking (`track(fontSize)`), Medium weight, sentence case.
- **Headline:** 2 to 4 short lines, left-aligned, top-left of the frame, never over the hero's face or focal point. Roughly 8 to 10 words total.
- **Support line:** one sentence, Light weight, small, bottom-right or bottom-left, in the same colour as the headline at ~80% strength.
- **Highlight word box:** 1pt outline in the accent, 4pt radius, 4 to 6pt horizontal padding, no fill on white fields; white fill on saturated fields.
- Handwriting (Caveat) and signature fonts stay only where CLAUDE.md allows them.

## 5. Imagery
- Cut-outs only: transparent PNG/WebP, clean edge, no halo. One hero per frame, 50 to 70% of frame height.
- Subject must be recognisable and place-specific (temple, tower, desert animal, suitcase, globe). Prefer 3D-render or high-gloss photographic finish with saturated colour.
- Soft contact shadow under grounded objects; none for floating ones.
- Ribbon passes **behind** the subject on the far side and **in front** on the near side so it reads as wrapped. Keep one clear loop, not a knot.
- People appear as a single figure in motion, never a crowd. Avoid faces as the focal point of data screens.
- Always provide alt text; decorative ribbon text is hidden from assistive tech.

## 6. Layout
- Compose on a 4pt grid, outer margin 16 (mobile) or 24 (posters). Card radius from tokens (`radius.card`, `radius.tile`).
- **Poster/card template:** headline top-left, hero lower-centre bleeding off the bottom or right, support line bottom, logo/wordmark top-left or bottom-left at small size.
- **Bento grid** for marketing (as in the reference): mixed portrait, square and wide tiles, 16pt gutters, each tile one colour and one idea. Tiles never share a colour with a neighbour.
- Calls to action stay Brand Black pill buttons; one per screen.

## 7. Motion (expressive moments only)
- Ribbon draws on once (transform and opacity, 300 to 400 ms ease-out) when a trip cover, stamp, or recap appears. No looping.
- Hero settles in with a small rise and fade, 200 to 300 ms.
- Tilt, flip and stamp rules from CLAUDE.md apply unchanged. Reduced motion: instant or crossfade.

## 8. Voice
Short, warm, a little cheeky, in plain words. Pattern: **"[Plain promise], [place-flavoured twist]."**
- "Trips, but make them shared."
- "Everyone paid? Everyone's settled."
- "Split it. Skip the maths."
- "Plans together. Memories along."
Never: corporate, finance jargon, exclamation stacks, "seamless", "revolutionary".

## 9. Do / Don't
| Do | Don't |
| --- | --- |
| One field colour, one ribbon, one highlight word | Gradients with three or more colours, multiple ribbons |
| Large cut-out subject with room around it | Collage of small photos |
| Sentence-case headline with tight tracking | All caps display type |
| Let the trip's own colour lead | Add a new brand colour per campaign |
| Keep functional screens white and calm | Put ribbons or heavy colour behind forms and ledgers |
| Pair every colour state with text or icon | Use orange or green alone to mean owed or settled |

## 10. Quick checklist for any new asset
1. One idea, one headline, one highlighted word?
2. One flat field colour from the trip palette, AA contrast?
3. One cut-out hero, one ribbon wrapped around it?
4. Geist only, sentence case, left-aligned?
5. One Brand Black pill CTA if interactive?
6. Reduced-motion and alt text covered?
