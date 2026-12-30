# AGENTS.md: Flutter app (`apps/mobile-flutter`)

The web rules in the root `AGENTS.md` do not apply here. Its prohibitions, workflow and comment ban do.

## 1. Read first

In `apps/docs/mobile/`: `development.md` before you run the app, `releasing.md` before a build (fastlane, never EAS or the Homebrew fastlane), `architecture.md` before you change navigation, layout or data. Design work needs the `kallo-design` skill and its `mobile.md`. The folder map is in `docs/ARCHITECTURE.md`, under "`apps/mobile-flutter/lib/` — Flutter".

For “beta” or “TestFlight”, use **Kallo Beta** (`com.khoivo.nham.beta`) on `build/ios-kallo-beta` with `profile=kallo_beta`. Verify the change on that ref and the build in its internal group. Only an explicit regular Kallo release candidate request calls for `app_store_release`. App Review needs separate approval.

## 2. Gates

- While you build: `flutter analyze`, and `flutter test` on the tests that cover the code you changed. CI runs the full suite on every push and a failure blocks the merge, so leave it out locally.
- From the repo root: `bun check:structure`, `bun check:comments` and `bun check:conventions`.

## 3. Conventions

- **Cupertino wins by default.** Where Cupertino ships a widget for the job, a hand-rolled one needs the ADR that `mobile.md` describes. Routes are the exception: use `MaterialPage`, because a `CupertinoPage` loses the theme's full-width back drag.
- **Feature first:** code lives in `lib/features/<feature>/` and moves to `lib/shared/` or `lib/services/` when a second feature needs it. One feature does not import another's files.
- **Layout reads the window, never the device.** Use `WindowLayout` (`lib/shell/window/`), with no `Platform`, device-name or orientation checks. A screen keeps one `State` whether it shows one column or two, and each pane's scroll view sits under a `GlobalKey`, because a second scroll view on the same controller crashes.
- **Parity:** match the web source 1:1, transitions and exact spacing included. The canvas, buttons, inputs, hit targets and the shell follow `mobile.md` instead.
- `test/` mirrors `lib/` without the `widgets/` and `logic/` layers: `test/features/<feature>/[<sub-concern>/]`.

## 4. Gotchas

- **Locale files over 50 KiB stall a widget test forever.** Pass `FsL10nLoader` from `test/l10n_test_loader.dart`.
- **Text widths are wrong in tests without `loadAppFonts()`** (`test/app_fonts.dart`): each glyph is about 1em wide, so a good layout fails and a bad one can pass.
- **Golden tests** also need `loadIconFonts()`, `useTolerantGoldens()` (`test/golden_tolerance.dart`) in `setUpAll`, and a real `Scaffold` as host. After an intended change, run `flutter test --update-goldens <path>` and look at the PNG before you commit it.
- **iPhone Duo:** check a layout change with `flutter test test/shell/poses`. Its renders draw shadows as solid slabs unless you pass `DUO_OUT` (`development.md`).
- **A detail pane covers the shell's shadow.** In two panes the detail is still a route above the tab shell, so it cuts off anything the shell floats over it. The Circle thread redraws that shadow (`lib/features/circle/widgets/thread/thread_capsule_shadow.dart`), and a new detail pane has to do the same.
- **API:** decimals arrive as strings, and targets are `null` until onboarding is complete.
