# Design system: Concept A, "Wayfinding"

The approved direction. Boards: `docs/design/concept-a-*.png` (source: `concept-a.src.html`).
Living references in development: **`/dev/design`** (member app) and **`/dev/console`** (staff console).
Treat the boards as the spec. Do not redesign screens into a generic dashboard.

## Principles

1. **Lines, not boxes.** Sections are separated by 1 px hairlines and whitespace. No cards, no drop
   shadows on page structure, no gradients. The seat plan is the only drawn object, drawn like a plan.
   The only outlined containers are functional groups: the time bar, the seat plan, the QR frame
   (`rounded-lg border border-accented`).
2. **Monochrome until it matters.** Ink and greys do all structural work. Blue, green, amber and red
   mean booking state, and nothing else, in both apps. Primary actions are ink (black on the member app,
   near-white on the console).
3. **Two rooms, one building.** Members get a light, spacious app with one decision per row (and a
   dark mode on request). Staff get a dark, dense console grouped by what needs doing now. Same
   typeface, same words, same states.

## Where things live

| What | File |
|---|---|
| Colour tokens (light + `.dark`), type scale, motion, page transitions, utilities (`num`, `hatch`, `pb-safe`) | `app/assets/css/main.css` |
| Nuxt UI component geometry (sizes, focus, overlays) | `app/app.config.ts` |
| Words, tones and marks for every state; seat features; initials | `app/utils/vocabulary.ts` |
| Routes and navigation (member nav, tab bar, console sidebar) | `app/utils/navigation.ts` |
| Layouts: member (`default`), staff (`admin`), signed out (`auth`) | `app/layouts/` |
| Member shell: tab bar, phone title, account menu, theme toggle | `app/components/shell/*.vue` (`Shell…`) |
| Signed-out backdrop: floor plan, signage panel | `app/components/auth/FloorPlan.vue`, `Signage.vue` |
| Shared components | `app/components/*.vue` |
| Console components | `app/components/console/*.vue` (auto-named `Console…`) |

These files are owned by `main`. Feature branches use them and do not edit them; if one needs a
change, report it so it is made once, on `main`.

## Tokens

Use Nuxt UI's semantic utilities; they switch between the member (light) and console (dark) palettes.

| Use | Class | Light | Dark |
|---|---|---|---|
| Headings, values | `text-highlighted` / `text-default` | #0A0A0A | #EDEDEF |
| Secondary text | `text-toned` | #525252 | #A1A1A8 |
| Labels, meta, captions | `text-muted` | #737373 | #7C7C84 |
| Disabled, booked seats only | `text-dimmed` | #B8B8B8 | #4E4E55 |
| Page | `bg-default` | #FFFFFF | #0B0B0C |
| Side panel / subtle band | `bg-muted` | #FAFAFA | #111114 |
| Hover, booked seat | `bg-elevated` | #F5F5F5 | #16161A |
| Selected row / nav | `bg-accented` | #EBEBEB | #1C1C22 |
| Hairline between sections | `border-default` | #EBEBEB | #1E1E22 |
| Container outline (time bar, plan, QR frame) | `border-accented` | #D9D9D9 | #2A2A30 |
| Control outline (inputs, outline buttons, free seats) | `ring-control` / `border-control` | #CFCFCF | #34343B |
| Control outline, hover | `ring-control-hover` | #A3A3A3 | #55555E |

**State colour** is applied only through the vocabulary: `TONE[tone].mark` (dots), `.ring` (hollow rings),
`.text` (AA-safe text), or the components below. Tones: `reserved` blue, `active` green, `overdue` red,
`missed` amber, `ended` grey. Never use raw palette classes (`text-green-600`, `bg-blue-50`) or hex in
templates. The member dock (white text on `--sb-dock-bg`) is the one deliberate exception.

**Accessibility adjustments to the boards:** the board's ink-3 `#8F8F8F` and the state hues used as
*text* fall below WCAG AA (3.2–3.9:1) at 13–15 px. Text uses `#737373`, `#15844E`, `#A86500`, `#D93036`
(and `#7C7C84` on the console); dots, rings and bars keep the exact board hex (graphics need 3:1).

## Dark mode

- Members choose **Light / Dark / System** with `<ShellThemeToggle>` (in the header's account menu);
  `@nuxtjs/color-mode` through Nuxt UI, stored in `localStorage['nuxt-color-mode']`, default `system`.
- Dark is the console palette: the same `.dark` tokens serve the console and the member app. Write
  every component with the semantic utilities above (`bg-default`, `text-muted`, `border-accented`,
  `bg-inverted`…) and it works in both. Never `bg-white`, `text-black`, `text-gray-*`, hex, or `dark:`
  overrides with raw colours. The QR code stays on white (scanners need it).
- **The console is always dark.** Every `/admin/**` route gets `meta.colorMode = 'dark'` (and no page
  transition) from the `pages:extend` hook in `nuxt.config.ts`; don't add `html.dark` by hand.
- Inverted means "selected" in both modes: selected seats, the active date, tooltips and the primary
  button are ink on light and near-white on dark.
- The member dock is ink in light mode and a raised `#16161A` panel with a top hairline in dark mode
  (`--sb-dock-bg`, `--sb-dock-line`); its action stays a white button.
- `theme-color` follows the mode (`#FFFFFF` / `#0B0B0C`); the layouts set it.
- Check every screen in both: set `localStorage['nuxt-color-mode'] = 'dark'` before load.

## Type

| Role | Class | Spec |
|---|---|---|
| Place / page title | `text-display-sm md:text-display` | 26/30 phone, 44/48 desktop, 600, tight tracking |
| Section title | `text-title` | 20/28, 600 |
| Member reading text | `text-body` | 15/24 |
| Console text, member meta | `text-console` (the console layout sets it) | 13/20 |
| Labels above values | `text-caption text-muted` | 12/16 |
| Seats, times, ids, codes | `font-mono` | Geist Mono, tabular, no slashed zero |
| Counts in columns | `num` | tabular figures |

Seat labels and times are always mono: `W2`, `14:00–16:00` (use `<TimeRange>`). Ranges use an en dash,
separators a middle dot with spaces: `Sat 5 Dec · 14:00–16:00 · 2 hours`.

## Spacing and shape

4 px grid. Radius 6 px for controls and seats (`rounded-md`), 8 px for containers (`rounded-lg`).
Member column: 1200 px, page padding 20 px phone / 40 px tablet. Console rows 38 px, group headers 34 px,
header bar 48 px, filter bar 40 px.

**Member header.** One sticky top bar (`bg-default/85`, backdrop blur, bottom hairline, `z-30`):
56 px from md (mark, the three destinations, bell, avatar), 48 px on phones (mark, the page title once
the page's `h1` has scrolled under the bar, bell, avatar). Its height is `--ui-header-height`
(3rem / 3.5rem from md). Anything sticky inside a member page sits below it:
`sticky top-[calc(var(--ui-header-height)+1rem)]`, not `top-0`. Anchors and `scrollIntoView` already
land below it (`scroll-padding-top` on `html`). Phone pages keep their own back link under the bar.
The page scrolls the window; the header and the phone tab bar stay put. Overlays (`z-50`) and the dock
(`z-40`) sit above both.

## Sizes

- **Member app:** buttons and inputs `size="lg"` (40 px), the dock action `size="xl"` (44 px). Primary
  action `color="primary"` (ink); secondary `color="neutral" variant="outline"`; tertiary
  `color="neutral" variant="ghost"`; destructive `color="error" variant="outline"`.
- **Console:** buttons `size="sm"` (28 px) in bars and rows, `size="md"` (32 px) in panels and dialogs;
  inputs `sm`/`md`. Panel primary action is the near-white solid button.

## Components

| Component | Use |
|---|---|
| `PageHeader` | Top of every member page: crumbs (desktop) or back link (phone), display title, `#meta`, `#aside`, `#actions` |
| `SectionHeading` | 20 px section title + quiet hint + right-hand controls (legend, toggles) |
| `SeatTile` | A seat: `free / selected / booked / off`, sizes `md 56 / sm 52 / xs 40`, tooltip via `hint` + `detail`, `locked` when the limit is reached |
| `StatusDot` | Member state: dot + member word ("In your seat"); also `tone` + `label` for things like "Open now" |
| `StatusMark` / `StatusChip` | Staff state: ring (waiting), dot (live), ✓ / ⃠ (finished); chip adds the staff word |
| `TimeRange` | Mono `14:00–16:00` in the place's timezone |
| `PropertyList` + `PropertyRow` | Label/value rows without boxes |
| `ActivityTimeline` | Icon + sentence + mono stamp trail (booking events, alerts) |
| `InlineAlert` | A state needing attention, tinted by tone, with actions |
| `MemberDock` | Ink bar at the bottom (a raised panel in dark mode) carrying the current choice and the one action |
| `EmptyState` / `ErrorState` / `LoadingRows` | Every data view has all three (`compact` / `variant="console"` on the console) |
| `ListPager` | `21–40 of 142 ‹ ›` for `{ items, page, limit, total }` |
| `UserAvatar`, `BrandMark` | Initials circle; the product mark |
| `useConfirm()` | Promise-based confirmation (`destructive`, optional reason via `.withReason`) |
| `useNow(ms)` | Shared ticking clock for countdowns and relative times |
| `useMediaQuery(q)` | Only when markup must differ by width |
| `ConsoleHeader`, `ConsoleViewTabs`, `ConsoleFilterBar`, `ConsoleChip`, `ConsoleGroup`, `ConsoleRow`, `ConsolePanel` | Console page anatomy (see `/dev/console`) |
| `useConsoleCounts()` | Sidebar badges (`overdue`, `adminRequests`) |

Nuxt UI primitives (`UButton`, `UInput`, `USelect`, `USelectMenu`, `UFormField`, `UForm`, `UModal`,
`USlideover`, `UDropdownMenu`, `UPopover`, `UTooltip`, `UTabs`, `UCalendar`, `UPinInput`, `USwitch`,
`UCheckbox`, `UToast`) are themed and should be used for controls. Do not use page-template components
(`UCard`, `UPage*`, `UDashboard*`, `UPricing*`, `UBlogPost*`): they bring a generic look.

## Page anatomy

**Member page** (default layout, light or dark):

```vue
definePageMeta({ access: 'member' })
<PageHeader :crumbs title> <template #meta>…</template> </PageHeader>
<section class="mt-9 border-t border-default pt-6"> <SectionHeading …/> … </section>
<MemberDock :show> … </MemberDock>   (only when there is a pending choice)
```
One decision per row. Phone first (390 px): the tab bar is always there, except that the dock covers it.

**Console page** (`layout: 'admin'`, dark):

```vue
definePageMeta({ layout: 'admin', access: 'staff' })
<div class="flex h-full min-h-0">
  <section class="flex min-w-0 flex-1 flex-col">
    <ConsoleHeader title="…"> <ConsoleViewTabs v-model …/> <template #actions>…</template> </ConsoleHeader>
    <ConsoleFilterBar summary="…"> <ConsoleChip …/> </ConsoleFilterBar>
    <div class="min-h-0 flex-1 overflow-y-auto"> <ConsoleGroup …> <ConsoleRow …/> </ConsoleGroup> </div>
  </section>
  <ConsolePanel :open @close> … </ConsolePanel>
</div>
```
Group by what needs doing now; groups that need action start open, finished ones collapsed. The
selected item lives in the URL (`?id=`), so a panel can be linked and survives reload. Below lg the
sidebar slides in; below 1280 px the panel slides over; below md, rows drop secondary columns.

## Behaviour

- **Every data view** has loading (skeleton shaped like the content), empty (one plain sentence and the
  next step), and error (server message + retry) states. Never a blank screen or a spinner alone.
- **Mutations** go through `useAction()` (busy state, toast with the backend's message on failure).
  Consequential or destructive actions confirm first with `useConfirm()`, naming the object
  ("Cancel W2 and W3?") and the consequence.
- **Times** are shown in the place's timezone (`shared/utils/time.ts`). Countdowns use `useNow`.
- **Copy:** plain, sentence case, the member's words ("In your seat", "Check out now"), staff words on the
  console ("Checked in", "Overdue"). No exclamation marks, no "Oops", no jargon such as status enums.
- **Accessibility:** semantic HTML, `aria-label` on every icon-only button, visible focus, keyboard
  operation for rows and seats, 40 px touch targets in the member app, AA contrast (never lighter than
  `text-muted` for content), `prefers-reduced-motion` respected (global).
- **Motion:** 150–250 ms, `ease-standard` (`cubic-bezier(0.2, 0, 0, 1)`) for things arriving and
  `ease-out` for things leaving; animate `transform` and `opacity` (and colour), never layout. No bounce,
  no decorative animation. `prefers-reduced-motion` turns every transition off (global rule in main.css).
  - Page transitions (`app.pageTransition`, `out-in`): fade out 150 ms, in 200 ms; between phone tabs
    also an 8 px slide in the direction of the tab (`html[data-nav-dir]`, set by the member layout).
    The page key ignores the query, so filters and in-page tabs never transition.
  - Tab bar: a 2 px ink bar slides between tabs (250 ms); a pressed tab scales to 0.96. Tabs and the
    desktop nav switch to the destination as soon as the navigation starts.
  - Seats scale to 0.96 while pressed; the dock slides up 250 ms, down 150 ms.

## Signed-out screens

`layout: 'auth'` (sign in, register, verify email, forgot and reset password). From lg: the form
column (≤ 400 px) on `bg-default`, and on the right a `bg-muted` signage panel: `<AuthFloorPlan>` (a
reading room drawn in hairlines: walls and door, a window band with carrels, two reading tables, group
tables, the desk; a few seats ink, two with a state dot), the line "Find a seat. Check in with your
phone." in display type, and three numbered facts. Below lg the plan is a quiet band behind the
header, then the form. Every ~2 s one free seat turns ink and back (200 ms fade), none with reduced
motion. The plan is inline SVG drawn with `currentColor` and the theme tokens, so it follows the mode.
