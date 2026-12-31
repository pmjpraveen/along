# along: from a designer's idea to a shipped app

*A case study in product strategy, design and building with AI.*

> Lines marked **[FILL]** need your real numbers or story. Everything else comes from the repo, the PRD and the commit history.

---

## TL;DR

**along** is a mobile app (iOS + Android) for groups on a trip: one shared itinerary, who paid what, exact-participant splits, settle-up, and memories at the end. I'm a designer by training. I designed it, wrote the specs, and shipped it myself with Claude Code as my engineering partner: 7 sprints, ~100 commits, a Supabase backend, a marketing site, store listings and a launch film.

- **Role:** product, design, and (new for me) engineering
- **Stack:** Expo, React Native, TypeScript, Supabase (Postgres, RLS, Realtime, Edge Functions), TanStack Query
- **Timeline:** first commit 29 Sep 2026, showreel 6 Oct 2026 **[FILL: store approval / public launch dates]**
- **Result so far:** **[FILL: downloads, trips created, weekly active trips, rating]**

---

## 1. The problem

Group trips run on three apps and one tired organiser. The itinerary lives in WhatsApp, the money in Google Sheets, and the photos in Google Photos. The person who booked the hotel becomes the unpaid accountant.

I saw this myself on trips with larger groups, where the organiser ends up holding it all together. What I kept seeing:

- Expense apps assume everyone shares everything equally. Real trips don't: two people skip the boat ride, one person pays for the cab, a friend joins halfway.
- Itinerary tools feel like project management. Nobody wants a Gantt chart for a weekend in Puri.
- Splitting apps feel like accounting software. They say "debit" and "liability" to people who just want to know "do I owe Rahul?"

**The insight:** a trip is one object. Plans, money and memories belong together, and they all hang off the same thing: *who was actually there*.

---

## 2. Product strategy

### Who it's for
Friend groups and families planning trips of 3 to 12 people, where one person organises and everyone else just wants to show up. Includes people who haven't installed the app yet (more on guests below).

### What I chose not to build
A strategy is mostly the list of things you say no to. The PRD explicitly excludes: booking, AI trip planning, receipt OCR, route optimisation, a social feed, public profiles, recommendations, loyalty, advanced analytics and automatic currency conversion.

Every one of those is a bigger, more crowded product. along wins by being the *calm* tool for a group that already knows where it's going, not by competing with booking platforms.

### Four decisions that shaped everything

1. **Exact participants, not "split among everyone".** Membership of a trip never implies participation in an expense. Each expense names who is in it. This is the feature that makes the money feel fair.
2. **Guests are first-class.** A friend can be added by name and settled with before they ever install the app. When they join later, the organiser links them to their guest profile. We never merge by name.
3. **`paid_by` and `added_by` are different people.** Someone can log the cab on behalf of whoever paid. Small, but it's what makes it usable in the real world.
4. **Balances are never stored.** They are always computed from an append-only ledger. Settlements can't be edited or deleted; mistakes are reversed with a mirror entry. The numbers are boring on purpose, so that nobody has to argue about them.

### Scope and sequencing
I broke the work into seven sprints, each with its own doc (stories, acceptance criteria, user flow, journey map):

| Sprint | Epic |
| --- | --- |
| 1 | Foundations |
| 2 | Trips and people |
| 3 | Itinerary |
| 4 | Expenses (equal split) and balances |
| 5 | Full splitting and settlement |
| 6 | Realtime, offline and polish |
| 7 | Completion, memories and the passport |

The order is the strategy: the first thing a group needs is to *be on the trip together*, then to *plan*, then to *pay*, then to *remember*. Each sprint ships something a real group could use.

---

## 3. Design approach

### The feeling
Personal, lightweight, calm, playful, premium, travel-oriented. The app started in deep Forest Ink green with a Bright Green accent. It ended up quieter: plain white pages, Brand Black (`#222222`) for text, primary buttons and the wordmark, one grey (`#6a6a6a`) for everything secondary, pill buttons, and blocky display type at the moments that matter. The colour comes from the content instead: each trip gets one of six warm card colours (peach, periwinkle, sand, olive, ice blue, butter). The anti-reference: a corporate dashboard or accounting software.

### Principles I held myself to

- **The common case is fastest.** Adding an expense takes three taps or fewer using defaults: payer is me, equal split among selected people, date today. Advanced split, category and receipt are progressively disclosed.
- **Plain words for money.** "You owe Rahul ₹800", not a ledger. We say *owes* and *paid*, never debit or liability.
- **Colour never carries meaning alone.** Every state pairs colour with words or an icon. Alarm Red is for errors and destructive actions only, never a money sign. I dropped the coloured header gradients and the green buttons because they made every screen compete for attention.
- **Every data screen has four states:** skeleton, contextual empty state with one action, error with retry, offline indicator. Forms keep their data on error.
- **Guests look like people, not leftovers:** dashed ring and a Guest tag, but the same size and spacing as everyone else.
- **Motion explains, it doesn't decorate.** No looping animation. Only transform and opacity. Reduced motion honoured. Money never tweens; it shows its exact value at once. The few delight moments are single, short and skippable: the passport stamp, trip completion, "everyone is settled".

### The passport
At the end of a trip each member gets a collectible stamp (a double ring, black caps, a small dot). It's the emotional close of the product, and the one place I let myself be playful. It exists because trips deserve an ending, not a "paid" status.

### A design system that the code can't break
Tokens come from the Figma design system and DESIGN.md into one file, `src/theme/tokens.ts`. No hard-coded colour, type or spacing in screens. Geist Sans only. That is the single biggest reason a designer can ship UI that stays on-brand: the system, not my discipline, holds the line.

---

## 4. How I built it: AI as a design engineer's workbench

### Where I started
I'm a native designer. I could specify an interaction down to the pixel and the easing curve, but the distance between "this is how it should feel" and "this is running on a phone" was always someone else's job, and a translation loss.

### The workflow
1. **Write the source documents first.** A PRD, an architecture/API spec, a database schema doc, seven sprint docs and DESIGN.md. These became the contract.
2. **A `CLAUDE.md` that encodes the rules.** Money is integer minor units. Business rules live in `security definer` RPCs. Balances only from the ledger. Layers: `domain` (pure) → `api` (the only Supabase caller) → `hooks` → UI. Design tokens only. Animation rules. Test rules.
3. **One sprint, one story at a time.** Claude reads only the current sprint's doc and builds against its acceptance criteria. No building ahead.
4. **Data model and RLS before screens.** The security and money logic were settled before any pixel.
5. **Tests as the trust boundary.** Split and balance math is pure and exhaustively tested (all four split methods, rounding looped across ranges of amounts and participant counts, balances summing to zero). Database changes ship with pgTAP tests (cross-trip isolation, immutable settlements, idempotent creates). Bug fixes start with a failing test.
6. **Then I iterated on feel directly in the build.** Look at the commit log: plan-card spacing from 12pt to 16pt, splash cut to about one second, sheets that close with a short ease so the screen is usable at once, a pinned back button while pulling to refresh. That's design work done in code, in minutes, not in a handoff.

### What changed for me

| Before | After |
| --- | --- |
| Spec, hand off, wait, review, file feedback | Change the value, see it on the device |
| "Engineering will figure out the edge cases" | I wrote the edge cases into the PRD, and they became tests |
| Motion described in a doc | Motion built, tuned and reduced-motion-safe |
| Design system as a Figma file | Design system as generated tokens the build can't bypass |
| Backend as a black box | I can read a migration and an RLS policy and tell you why it's right |

### What AI did well, and where I stayed in charge
- **Did well:** boilerplate and wiring, Postgres functions and RLS, test suites, Expo and EAS plumbing (build and submit webhooks, an in-app update bar), the marketing site, the OpenStreetMap preview that replaced a crashing map SDK.
- **I decided:** what to build, what to cut, the money rules, the tone of every sentence, and when something felt wrong. AI is fast at the *how*; the *what* and the *feel* stayed mine.
- **What I'd tell another designer:** the leverage isn't "prompt and pray". It's writing precise documents and rules, then letting the AI hold you to them. The more specific my spec, the less I had to fix.

**[FILL: one or two honest moments where AI got it wrong, you caught it, and what you learned.]**

---

## 5. The launch

I treated launch as part of the product, not an afterthought.

- **Landing page at getalong.xyz:** Vite + React + Tailwind, scroll-driven hero showing real app screens, FAQ, five search-focused landing pages, a prerendered home page and SEO metadata. Rebuilt in an Apple-style direction once the first version felt generic.
- **Compliance pages:** privacy, terms and an in-product delete-account page (required by the stores, and the right thing to do anyway).
- **Store assets:** iOS screenshots at 6.5" and 6.9", Android phone screenshots and a Play feature graphic.
- **Launch film:** a 30-second, 1920×1280 showreel of a Puri trip (renderer, score and final MP4), plus a launch post and a "what it's built with" graphic.
- **Distribution:** Expo EAS for builds and submissions, with a webhook-driven in-app update bar.

**[FILL: where you launched (Product Hunt, X, LinkedIn, friends and family trips), dates, and store review outcome.]**

---

## 6. How it's going

**[FILL: this section needs your real numbers. Suggested structure:]**

| Metric | Value |
| --- | --- |
| Downloads / installs | |
| Trips created | |
| Average group size | |
| Expenses logged per trip | |
| Trips that reach "everyone is settled" | |
| Guests who later joined | |
| Store rating | |

**What's working:** **[FILL: e.g. the join link, the passport stamp getting shared, settle-up clarity]**
**What's not:** **[FILL: honest drop-offs, confusing moments from real trips]**
**A user quote:** **[FILL]**

---

## 7. What's next

Guided by what's *not* in the MLP, and by what real trips teach me **[FILL: adjust to your actual plans]**:

1. **Make the first trip effortless.** Sharper onboarding and the join flow, since every trip begins with one organiser inviting the rest.
2. **Reminders and nudges that stay calm.** Gentle "you still owe" and "trip tomorrow" prompts, never nagging.
3. **Richer memories.** Shared albums and the end-of-trip recap, building on the passport.
4. **Multi-currency, carefully.** Trips abroad need it. Manual rate entry first; automatic conversion only once the ledger rules are airtight.
5. **Grow through the trips themselves.** Every trip invites 4 to 10 people; the join page and the passport stamp are the growth loop.
6. **Sustainable model.** **[FILL: free for groups with a paid tier? one-time? undecided?]**

---

## 8. What I learned

- **Cut scope until the product has a point of view.** The "no" list did more for along than any feature.
- **Put the hard rules in the database.** If the ledger can't be edited, nobody has to trust anyone.
- **Specs are the new craft.** Writing precise, testable documents is design work, and it's what lets AI build the right thing.
- **A designer who can ship tunes the details nobody else would notice** and notices when they matter.
- **The tools finally let one person hold product, design and engineering in their head at once.** That's not a shortcut around engineers; it's a new, smaller loop for the person who cares most about the feel.

---

*Links:* getalong.xyz **[FILL: App Store / Play Store links]** · Launch film `docs/launch/along-showreel-1920x1280.mp4`
