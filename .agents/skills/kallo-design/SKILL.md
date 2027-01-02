---
name: kallo-design
description: Use for any Kallo design or UI work, web or Flutter, production or mock. Holds the brand rules (palette, Lora + Be Vietnam Pro type, icon and copy rules), the canonical surfaces to imitate and the drift watchlist. Web rules are in this file and README.md; the Flutter app has its own calmer system in mobile.md, so read only the one for your platform.
user-invocable: true
---

# Kallo Design Skill

Kallo is an AI-powered Vietnamese meal tracker. Users describe meals in natural language — `2 mực kho mặn + 50gr nạc dăm luộc + 1 chén cơm + canh chua` — and the app decomposes them into Vietnamese ingredients, looks up real food-composition data, and returns a calorie and macro estimate. Visual direction is **Apple Notes on near-white paper**: a near-neutral canvas (`--kallo-surface`), white cards, neutral ink, warm beige for hover, selection, tracks and quiet fills. Restrained, more typography than chrome. Less is more.

## Owner rulings for web and mobile

- **One number per meal.** People see a single figure; the low and high bounds behind it are internal. Copy never says that Kallo shows a range (owner, 2026-12-03), and sample data uses whole numbers (`780 kcal`), never decimals.
- **No mono in a form.** A typed number uses the app font with `tabular-nums` (owner, 2026-12-02); the `font-mono` weight field is older, so do not copy it. On a phone, keep one row per nutrient: name on the left, value on the right, unit muted.
- **Action icons under a meal card** sit on the left on web and on the right in the app, for the thumb (owner, 2026-10-14). Do not unify them.
- **Count before you show it.** Containers, pills, icons and helper sentences are what made a native-looking screen feel heavy (owner, 2026-09-27). Cut each one the screen works without.
- **Decide what stays fixed before drawing variants.** Derive related sizes and positions from one layout rule. When a selection grows, measure the rendered glyph centres and the nearest visible edges across states and widths, including curves. For production controls, turn that check into a test and confirm it fails with a small deliberate offset.
- **Zoom in before you call it done.** Crop corners, borders, rings, ticks and gaps at 2x or more. A full-screen shot hides overlaps and uneven spacing.

## Platforms — pick your surface first

This skill covers two surfaces that share the **brand** (warm palette, logo,
Vietnamese-diacritic rule, no-emoji, Lucide icons) but **diverge in type, tokens
and layout**. Read only the doc for the surface you're building — not both.

- **Web** (Next.js / React — marketing + app): the sections below, plus
  `README.md`, `colors_and_type.css`, `preview/`, `ui_kits/kallo_app/`. Type is
  **Be Vietnam Pro + Lora** (Be Vietnam Pro replaced DM Sans as the primary UI
  sans web-wide — full Vietnamese diacritics; DM Sans remains only as a legacy
  fallback); tokens are `--kallo-*` CSS custom properties. Everything in
  the rest of this file and in `README.md` is the **web** system.
- **Mobile** (Flutter app, `apps/mobile-flutter`): read **`mobile.md`**. It is a
  *different, calmer* system — **Be Vietnam Pro** sans (Vietnamese-safe), a
  compact Threads / Apple-Health–tuned scale, **two** text colours, one 12px
  rhythm. Do **not** apply the web type scale or `--kallo-*` tokens to Flutter.

## How to use this skill (web)

1. **Read `README.md`** first — it has the full Content Fundamentals, Visual Foundations, and Iconography rules. It is the source of truth.
2. **Pull tokens from `app/globals.css`** — every `--kallo-*` color, type, radius, shadow and spacing variable lives there, and it is the source of truth. `colors_and_type.css` and `ui_kits/kallo_app/tokens.js` in this folder are an older snapshot (the retired cream palette) that only the previews use; where they disagree with `globals.css`, `globals.css` wins.
3. **Inspect the preview cards in `preview/`** — 26 cards covering color, type, spacing, components and brand. Each is a self-contained HTML snippet you can crib from.
4. **Steal from the UI kit at `ui_kits/kallo_app/`** — JSX recreations of the Landing page, App Shell, Sidebar, MealInput, MealCard, TodayDock, Heatmap, WeightChart, and three screen-level compositions. The kit boots from `index.html` with no build step.
5. **Use real assets** — `assets/logo-wordmark.svg`, `assets/mark-nh.svg`, `assets/favicon.svg`. Do not redraw the wordmark.

## When the user asks you to build something

If they want a **visual artifact** (slide, mock, throwaway prototype, marketing surface): copy the assets you need out of this skill folder into the working project, link `colors_and_type.css` for the fonts and type, override its older `--kallo-*` colors with the values in `app/globals.css`, follow the type and color rules from README.md, and produce a single self-contained HTML file the user can view. Prefer Lora for any text above 18px; prefer Be Vietnam Pro for everything else.

If they're working on **production Next.js code** for the Kallo app: read the real components in this repo; this skill is a reference, not a replacement. `app/globals.css` defines the `--kallo-*` tokens, the named type ramp (`text-display`, `text-h1`–`text-h4`), the signed-in text sizes (README → "Signed-in app type"), the semantic spacing (`p-card`, `gap-section`, `py-band`) and the warm shadow scale, and re-points the shadcn tokens (`primary`, `destructive`, `ring`, `border`) at the palette. `components/ui/button.tsx` holds the `buttonVariants` table. The live specimen page is `/design-system` in the running app (unlisted, noindexed).

If the user invokes this skill **with no other guidance**: ask them what they want to build (deck? marketing page? prototype? new app screen?), get a couple specifics (audience, surface, length), then act as an expert designer who outputs HTML artifacts *or* production code, depending on the need.

## Canonical surfaces — mimic these specifically

When in doubt, pattern-match against these specific files. They are the hand-designed surfaces. New work should look like them, not like "a Tailwind dashboard".

- `components/landing-page/header.tsx` and `components/landing-page/hero/` — the landing page
- `components/app/navigation/desktop-sidebar.tsx` — the rail
- `components/onboarding/wizard-shell.tsx` — the onboarding modal pattern
- `components/logging/feed/feed-area.tsx`, `components/logging/feed/persisted/persisted-meal-card.tsx` and `components/logging/input/composer/meal-input.tsx` — the full logging surface
- `components/dashboard/progress/adherence-heatmap.tsx` + `heatmap-colors.ts` — the consistency map

Skim `README.md → Canonical surfaces` for what each one teaches.

## Drift watchlist — what NOT to copy

The README has a full **Drift watchlist** section calling out 8 anti-patterns that crept into `components/nutrition/*` and parts of `components/dashboard/progress/*` from session-to-session drift. Read it before generating any dashboard or analytics view. The high-frequency offenders:

1. **A cold red** for a negative state — `destructive` is mapped to `--kallo-danger` (terracotta) in `app/globals.css`; never reach past it for a pure red.
2. **Tiny-dot disease** — `h-1.5 w-1.5 rounded-full bg-kallo-accent` as decoration before every label. Dots earn their place only when they encode status.
3. **Trend-arrow icons** — `TrendingUp` / `TrendingDown` are SaaS tropes. Write the trend in Lora italic instead.
4. **Pill + icon + destructive coloring** combos for negative states — replace with Lora-italic prose copy.
5. **`bg-card/55` opacity tricks** — use solid `bg-white` or `bg-kallo-surface`; hierarchy comes from borders, not alpha.
6. **Eyebrow inflation** — one eyebrow per section, max two per screen. Long-form pages drop them entirely.
7. **Macro shorthand `P 22%`** — write `P: 38g` (with unit) or "22% of protein target" (with the word). Never letter+number alone.
8. **Type/radius zoo** — one type scale per card, one radius family per card. If you find yourself writing four different `rounded-[…]` values inside one component, stop.

## Hard rules

- **Three text sizes in the signed-in app, on a computer:** 16 for what the person reads first, 14 for supporting text and navigation, 12 for small labels. Ask for a class (`text-base`, `text-sm`, `text-xs`, or `text-body`, `text-detail`, `text-label` where the phone is 1px smaller), never a pixel value. Big figures and titles keep their own sizes. The table is in README → "Signed-in app type".
- **Sentence case** for every button, link and heading. UPPERCASE only for small section labels (12px in the app, the 10px eyebrow on public pages).
- **No emoji.** Anywhere. Use Lucide icons instead.
- **Icon allowance is small**: `ArrowRight`, `ArrowUp`, `Sparkles`, `Flame` (once, the calorie ring), `Check`, `ChevronDown`, and the four nav-rail icons. Anything else needs to justify itself.
- **No pure red, no pure green, no purple gradients.** Status colors are sage `#7ca368` and terracotta `#d37b69`. One exception (owner, 2026-10-14): the delete action inside a confirm uses conventional error red (`--kallo-error-fill` behind white text, `--kallo-error` for red text), and every web confirm goes through `components/shared/confirm-dialog` (medium-500 Lora title, one filled action, Cancel bare until hover).
- **Lora is never bold** — 400 normal or 300 italic light. Exception (owner, 2026-10-14): dialog titles — `ResponsiveModal` (Log weight) and `ConfirmDialog` — are Lora medium (500), and so are landing page titles (owner, 2026-12-23). The signature treatment is the second clause of a headline in italic 300 at `--kallo-accent` (`#c9a87c`).
- **No photography in the product.** Marketing imagery, if used, must be warm-toned (tungsten/golden hour), grainy, never blue-cast.
- **Preserve Vietnamese diacritics** in dish names — never anglicize `phở`, `bún chả`, `mực kho`.
- **Ink is the neutral pair** — primary `#141413`, muted `#6E6D66` (never lighter), hairlines `#E8E6DC` — and **brown (`--kallo-btn`) fires on exactly one primary CTA per surface**; selected/hover states are the beige `--kallo-hover` wash + black text (+ semibold when selected), never a filled umber or black pill. See README → "Visual foundations" (Color / Hover, press & selection).
