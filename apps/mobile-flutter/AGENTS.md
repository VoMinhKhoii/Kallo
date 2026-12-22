# AGENTS.md — Flutter App (`apps/mobile-flutter`)

Rules for everything under this directory. The web rules in the root `AGENTS.md` (TanStack Query, shadcn, Tailwind, Biome, bun test, …) do **NOT** apply here. Root prohibitions on secrets and remote DB pushes still do.

## 1. Read First

Before developing or releasing, read `apps/docs/mobile/`:
- `development.md` — local run loop (`bun dev:mobile` from the repo root, or `./tool/run_dev.sh` here), env/dart-defines, the iCloud→`/tmp` mirror + codesign caveat, CocoaPods gotchas.
- `releasing.md` — TestFlight pipeline: `fastlane ios beta`, manual signing scoped to the Runner target, export compliance.
- `architecture.md` — app structure and web-parity mapping.

Builds run from a `/tmp` mirror (iCloud file-provider breaks codesigning) and ship via fastlane — **not** the web `bun`/EAS flows.

## 2. Gates

- After each coherent chunk: `flutter analyze`, and `flutter test` on the tests that cover the code you changed. Before signing off: the full `flutter test`, once.
- From the repo root: `bun check:structure` (400 lines per `.dart` file, 200 per widget file; folder layout in `lib/` and `test/`; no barrels), `bun check:comments` (no code comments, `///` included; a decision goes in an ADR in `docs/adr/`) and `bun check:conventions` (no re-export of another folder's file). Each failure message says what to do instead.
- Design/UI work requires the `kallo-design` skill (mobile platform: `mobile.md` — Be Vietnam Pro, calm Threads-tuned type scale), same as the root rule.
- **Cupertino wins by default.** Where Flutter ships a Cupertino widget for what you are building, use it. A hand-rolled widget is only allowed where an ADR in `docs/adr/` that names it cites a specific defect in the Cupertino equivalent — a measured number, a reproduced bug, or a system rule the platform breaks — plus the trigger that retires the exception. "We already have one" is not a defect. Full rule and conversion table: `.agents/skills/kallo-design/mobile.md`, *Platform — Cupertino wherever it exists*. The one exception running the other way is routes: `MaterialPage`/`MaterialPageRoute` is correct app-wide, because a `CupertinoPage` opts the route out of the theme's full-width back drag.

## 3. Structure Conventions

The folder map, one line per folder, is `docs/ARCHITECTURE.md` → "`apps/mobile-flutter/lib/` — Flutter"; run `ls` for what is there today.

- Inside a feature (`lib/features/<feature>/`): `screens/` (routed pages) · `widgets/[<sub-concern>/]` (presentation) · `logic/` (pure functions and BuildContext action helpers) · `data/` (Riverpod providers and feature-static tables) · `providers/` (Riverpod wiring).
- Outside features: `lib/shared/` (cross-feature widgets and helpers, one folder per widget primitive), `lib/services/` (infrastructure edges, one subfolder per concern), `lib/models/` (data models ported from web `lib/*/types.ts`, grouped by domain), `lib/shell/` (app scaffold, navigation and window layout), `lib/theme/` (tokens, the reference shape).
- Static tables live with their consumer (`features/<f>/data/`) or in `lib/shared/data/`. Widgets live under `widgets/`, screens under `screens/`.
- Feature-first: new code goes in `lib/features/<feature>/`, promoted to `shared/`/`services/` only when a second feature consumes it. Aim for one concern and ≤10 files per folder (subfolders don't count) before splitting into sub-concern subfolders. One widget per file by default; snake_case filenames. Full rubric: `thermo-nuclear-code-quality-review` skill.
- **Layout reads the window, never the device.** `WindowLayout` (`lib/shell/window/`) resolves the control edge, regular width, two panes and the fold from `MediaQuery` size and insets. No `Platform` checks, device names, idiom or orientation checks for layout. Every page stays out of the control column, the ones that put none of our controls in it included (the signed-out flow, onboarding, the paywall, an invite). A wide window uses `PageColumn` (one 560pt column) or `TwoPaneScaffold` and friends in `lib/shared/widgets/panes/`; sheets, dialogs, toasts and menus take their frame from `WindowRegions`. A screen keeps ONE `State` whether it renders as one column or two, and each pane's scroll view sits under a `GlobalKey` so a fold moves it: mounting a second scroll view on the same controller crashed the first two-pane screen. Full account: `apps/docs/mobile/architecture.md`, "Window layout".
- A real module may re-export a file in its own folder: that is the folder's public entry speaking for its internals (`toast/top_toast.dart` → `top_toast_pill.dart`).
- `test/` mirrors `lib/` (golden PNGs in a `goldens/` beside their test), and the mirror collapses the `widgets/`/`logic/` layer: a test lives in the folder its subject lives in — `test/features/<f>/[<sub-concern>/]`, `test/services/<concern>/`, `test/shared/<layer>/`. The helpers any test may reach for (`l10n_test_loader.dart`, `app_fonts.dart`, `golden_tolerance.dart`) and the tests that boot the whole app stay at the root.
- Sub-concern folder names are shared vocabulary: `states/` is a surface's loading/error/empty states, `chrome/` its own furniture (header, navigator, the bar it always shows).
- Parity work must match the web source 1:1 — interactions, transitions, and exact sizing/spacing, not just static layout. EXCEPTION: the iOS-native pass (2026-08-31) is a sanctioned app-wide divergence — canvas, buttons, inputs, hit targets and the shell (pill nav instead of the web drawer) follow `.agents/skills/kallo-design/mobile.md` and the approved canvas, not the web source.

## 4. Gotchas

- **Widget tests + l10n**: locale JSON >50KiB makes `easy_localization` isolate-decode and stall forever under fake-async. Pass `FsL10nLoader` from `test/l10n_test_loader.dart` in widget tests.
- **fastlane**: install via gem/bundler context described in `releasing.md`; the Homebrew fastlane breaks CocoaPods (reinstall pods if hit).
- **Simulator**: build from the `/tmp` mirror; iOS 26 runtime must be downloaded; ATS needs `NSAllowsLocalNetworking` for the local dev API; use idb clipboard-paste to enter text.
- **Measuring text width in a widget test requires `loadAppFonts()`** (`test/app_fonts.dart`). Without it every glyph renders in a ~1em placeholder: "CHẤT BÉO" measures 90pt instead of 59pt, which is enough to fail a layout that is fine — and, in the other direction, to pass one that is not.
- **Golden tests** guard APPEARANCE, which the value assertions cannot see: a legend swatch that stopped matching the cell it explains, a font weight on the wrong line. Both shipped green. They run inside the ordinary `flutter test`, so CI already gates them.
  - Regenerate after an INTENDED visual change with `flutter test --update-goldens <path>`, then **look at the PNG** before committing — an unreviewed regenerate turns the guard off silently. The diff is the review artifact; that is the whole point.
  - Call `useTolerantGoldens()` (`test/golden_tolerance.dart`) in `setUpAll`. It budgets ABSOLUTE differing pixels, not a percentage: a percentage scales with the canvas, and 0.5% was measured letting a whole-card golden pass a legend swatch that had lost its gradient.
  - Call `loadAppFonts()` AND `loadIconFonts()`. Without the latter every `Icon` bakes in as a tofu box, so the golden records a placeholder where the design has a glyph.
  - Give the host a real `Scaffold`. Without a `Material` ancestor every `Text` renders with Flutter's amber debug underline, and the golden records that as if it were design.
- **Discarding a staged meal is 1:1 with web.** Both offer a trash on every unsaved card, including the answer revealed right after an analysis, behind a confirm and a 5-second undo. Mobile calls `DELETE /api/v1/meals/pending/[analysisId]` (400 = already gone); web calls `discardPendingAnalysisAction`, which returns `not_found` rather than throwing.
- **A layout change is checked at iPhone Duo's windows too.** `flutter test test/shell/poses` renders every primary screen at each Duo window (outer display, inner display both ways, Split View, under a pinned video) and at a classic phone, and fails on a layout exception. Add `--update-goldens --dart-define=DUO_OUT=<absolute dir>` to get PNGs to look at. The gallery runs as an iPhone, so sign-in shows "Continue with Apple", and with `DUO_OUT` it paints real shadows (a plain test run paints them as solid slabs). The Log card's chevron can sit a few points off in these renders; that is not a product bug. The real simulator is one manual workflow away (`apps/docs/mobile/development.md`, "Checking layouts at iPhone Duo's window sizes").
- **A detail beside its list is painted above the tab shell.** In a two-pane window a `DetailPanePage` (the Circle thread) is still a route on the root navigator, so its surface covers whatever the shell floats over that pane. The side capsule's shadow was cut off in a straight line at the pane's edge until the thread redrew it (`lib/features/circle/widgets/thread/thread_capsule_shadow.dart`, which follows `navColumnCapsuleLink` through `shell/nav/over_shell/nav_column_shadow.dart`; the Log page beside the column wears the same). Anything else the shell floats beside a detail needs the same care, and the pose renders will not show it: their shadows are slabs.
- **Backend**: the app talks to `/api/v1/*` on the web dev server; Drizzle decimals arrive as strings, and targets are `null` for incomplete onboarding — model accordingly.
