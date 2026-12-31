# Mobile design system

The canonical Kallo **mobile** (Flutter) design system — type scale, the two text
colours, and the 12px spacing rhythm — lives in the `kallo-design` skill:

> **`.agents/skills/kallo-design/mobile.md`**

## Type ramp — metric-compensated (2026-09-02)

| Role | Size / weight | Token |
|------|---------------|-------|
| Hero | 40 / 400 | `dashHero` |
| Page title | 28 / 600, −0.6 | `kPageTitle` |
| Section header · Value | 16 / 600 · 16 / 400 | `kSectionHeader` · `dashValue` |
| **Body** | **16 / 400, leading 1.3, −0.2** | `dashBody` |
| **Name** (identity only) | **15 / 600** | `dashName` |
| **Meta** (secondary) | **14 / 400, −0.1** | `dashMeta` |
| Group label | 14 / 400 muted | `kGroupLabel` |
| **Caption** (by exception) | **12 / 400** | `dashCaption` |
| Eyebrow (dial labels only) | 11 / 400 UPPERCASE | `dashEyebrow` |
| Editorial serif | Lora 22 / 400 | `dashHeadline` |
| Wordmark (home masthead) | Lora 28 / 400 ink | `KalloTextStyles.serifRegular` |

**Why 16/14 (2026-09-02), superseding the Threads-scale 17/15.** Threads on
iOS was measured directly on 2026-09-01 — its feed body is not small, and the
calm 14/12 ramp had copied Threads' density while shrinking the type. But the
17/15 that replaced it were **SF Pro** sizes rendered in **Be Vietnam Pro**,
whose cap height is 0.74em to SF's 0.705 and whose advance is ~10% wider; at
the same number BVP is visibly larger and heavier, and the app still read big
at the reference values. 16/14 is the SF relationship translated into this
face (BVP 16 caps 11.8pt ≈ SF 17's 12.0), with a little negative tracking to
pull the wide advance in. The same pass set `ListRow` labels regular, lightened
`kInkMuted` to `#7A7870`, dropped the page title from 700 to 600, and made the
pill nav icon-only. Weight: BVP Medium reads semibold, so every 500 is now
400 and 600 survives only on page title, section header and name. `dashCaption`
12 is an escape hatch for compact components
that 14 measurably breaks, never a general tier.

The **gauge dials are outside this ramp**, on purpose. A figure pinned inside a
30–52pt arc is sized by the arc, not by the reading scale: `dashCaption`'s
"number pinned inside a gauge" exception is spelled out as four styles in
`shared/widgets/gauge/gauge_readout_type.dart` — figure **17/400** (Today),
**14/400** (Log header), unit **14/400**, denominator **12/400**, the same in
both variants. They are **pinned, not aliased**: the reading ramp has moved
underneath them twice (14/12 → 17/15 → 16/14) and the dial stayed at the sizes
the reference screenshot measures.

## Vertical rhythm — the section break (2026-09-01)

The 12px block rhythm is unchanged, with one asymmetry: the gap **above** a
`SectionHeaderRow` is **24** (`DashboardSpacing.sectionBreak`), while the gap
between that header and its own card stays **12** (`DashboardSpacing.block`).

A header equidistant between the card it labels and the card it does not gives
the eye nothing to group it with, and the page reads as one undifferentiated
stack. Doubling only the gap above binds the header to the content below it.
Scaling both would just make the same flat stack taller. Applied on the
Dashboard (`_Section`, and the day → "Recent meals" break) and on Nutrition
(`_group`), which is where the old `majorBreak` (20) lived under another name —
it is gone, absorbed by this token.

## Icon sizes

Use three sizes for controls and a separate size for data. Choose the token by role.

| Token | Size (pt) | Role |
|-------|-----------|------|
| `KalloIcons.primary` | 24 | Navigation, header icons and leading icons in settings rows |
| `KalloIcons.action` | 20 | Primary actions such as send, confirm and discard |
| `KalloIcons.tertiary` | 18 | Saved meal actions, Circle post actions, disclosure chevrons and inline controls |
| `KalloIcons.data` | 14 | Macro labels, nutrition dials, trend indicators and badges |

Keep the tap target at 44 pt (`KalloIcons.hit`) for all three control sizes.
Under saved meals, center the 18 pt glyph (`LoggingIcons.size`) in a 32 pt
selected or pressed circle (`LoggingIcons.wash`). The entire target responds to taps.

Use Lucide’s 1.5 stroke (`300`) for outlines. Use `Icon(FilledIcons.house)`
from [Kallo Filled](../../docs/FILLED_ICONS.md) for the matching active state.
The apps share filled navigation, feedback selections, send and stop actions,
selected reactions and macro glyphs. The Add menu and sheet keep the Log tab’s
outline pencil for meals and the outline gauge for weight. Circle post actions use
`KalloIcons.optical(icon)` to balance the heart, comment and copy glyphs
within the secondary control size.

## Platform — Cupertino wherever it exists (2026-09-07, inverted 2026-09-19)

Where Flutter ships a Cupertino widget or behaviour for the thing you are
building, **use it**. Material's ink ripple, spinning arc and bottom-up page
transition are the three things that make an app read as "a Flutter app"; this
one is iOS-first, and none of them is a per-surface taste call.

**What changed on 2026-09-19.** The rule used to end with an escape hatch — "a
widget the app already owns beats both" — and it was read as standing
permission, so the hand-rolled version won by default and nobody had to say
why. 387 of 598 Dart files import `material.dart`; seven import
`cupertino.dart`. The burden of proof is now inverted: **Cupertino wins unless
the app's own widget cites a specific defect** — a measured number, a
reproduced bug, or a system rule the platform breaks — **plus the trigger that
retires the exception.** "We already have one" is not a defect.

Three boundaries, spelled out with the full table in `mobile.md`:

- **The app stays on `MaterialApp`.** Every token hangs off `ThemeData`, and
  `TextField`/`InkWell` need a `Material` ancestor. Cupertino is a **widget**
  level choice, not an app-level one. Corollary: a Cupertino *route* gives its
  content no `Material` ancestor at all, so wrap it once at the opener or every
  `IconButton` inside throws at runtime.
- **The design system wins on look; the platform wins on behaviour.** Take the
  anatomy, gestures and timing; override SF Pro, system blue and frosted
  surfaces. `kallo_confirm.dart` is the worked example — an iOS alert wearing Be
  Vietnam Pro on a solid card, because "solid surfaces, no stacked
  translucency" outranks `CupertinoPopupSurface`'s default. This licenses
  overriding a widget's paint, not declining the widget.
- **A widget the app owns needs a cited defect.** Three qualify today, each
  re-verified on Flutter 3.44.1: `KalloMorphMenu` (`CupertinoContextMenu`
  relocates and scales the pressed widget 1.15x, and holds 800ms),
  `KalloAlertSurface` (`CupertinoPopupSurface` is translucent) and
  `KalloConfirmActions` (side-by-side actions make two short Vietnamese verbs
  ambiguous). `TopToast` is not an exception — Cupertino ships no toast.

**Routes are the exception that runs the other way.** A `CupertinoPage` builds
its own transition and never reads `pageTransitionsTheme`, so it opts a route
*out* of the app's full-width back drag. Since 2026-09-10 the Cupertino
transition is installed in the theme, which makes `MaterialPage` /
`MaterialPageRoute` the correct type app-wide. Do not "fix" this back.

## Grid cells are not cards (2026-09-07)

The micronutrient grid on Nutrition is the **one bordered surface on the
canvas**, and it is a deliberate exception to the fourth canvas decision
("cards on `kPage` carry no border and no shadow").

A card is a single wide slab: white against `#F8F7F4` at 1.07:1 is a weak edge,
but the slab's own width and the 12px gaps around it do the separating, so the
border adds nothing. A 2-column grid has neither — the cells are small, they
abut each other across a narrow gutter, and at 1.07:1 the run reads as one pale
field rather than as the *individual cells* the surface is asking for. The edge
is doing work here that surface contrast cannot do.

So the grid cells take `kHairline` + `KalloRadii.containerLg` (**16**), not the
card radius (a *met* cell swaps the pair for `successBorder` on
`successFaint` — same edge, coloured by state; see
`nutrition/widgets/nutrients/nutrient_grid_card.dart`). The tighter radius is part of the signal: a 16 corner on a
bordered small cell is visibly not the 22 a card wears, so the exception can
never be mistaken for the rule.

**This is a grid-cell rule, not a card rule.** Cards stay borderless at radius
22 everywhere, including on the same screen. Do not carry the hairline over to
anything that is not a multi-column grid of small cells.

The reference implementation is
`lib/theme/calm_tokens.dart` (`dashHero` / `dashValue`
/ `dashBody` / `dashName` / `dashMeta` / `dashCaption` / `dashHeadline`, the
native-pass header ramp
`kPageTitle` / `kSectionHeader` / `kGroupLabel`, `kInk` / `kInkMuted`, the
`kNav*` tokens for the icon-only bar). `dashEyebrow`
survives only inside components such as dial labels. Shared primitives include `shared/widgets/surface/kallo_primitives.dart`
(card, buttons), `shared/widgets/list/` (grouped card + rows),
`shared/widgets/typography/section_header_row.dart`,
`shared/widgets/form/kallo_text_field.dart`,
`shared/widgets/nutrition/meal_block.dart`, `shell/nav/` (floating bar).
The five glyph centres stay equally spaced. The active destination uses a
filled Lucide glyph and a highlight with a 4pt inset along the rail and the
curved cutout. Add opens its menu above the bar. See the geometry and paint
checks in `test/shell/nav/`.

It's a calmer, Threads / Apple-Health–tuned system, live on every tab and
sheet; auth and onboarding stay light-touch. See `mobile.md` for the full spec
and migration status.
