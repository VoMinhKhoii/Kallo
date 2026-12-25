# Mobile — Development

How to run and iterate on the **Flutter** app (`apps/mobile-flutter`) locally.

## Prerequisites

- **Flutter** 3.47.9 (`flutter --version`), the version CI pins, and the iOS toolchain (`flutter doctor`)
- **Xcode** 26+ with an iOS Simulator runtime installed. Release builds use Xcode 27.1 in CI
  (see [releasing.md](./releasing.md#ci-github-actions)). Xcode 27.1 needs macOS 26.6 or newer
- **CocoaPods** (installed; see [the CocoaPods gotcha](#gotcha-cocoapods-breaks-after-a-ruby-bump))
- The **`/api/v1` backend** running locally if you want real data (see [Backend](#backend))

## Quick start

**One command for the whole stack** (backend **+** app), from the repo root:

```bash
bun dev:mobile
```

This starts the `/api/v1` backend on `:3000` (skipped if already up), waits for it to answer, then runs the app on the simulator. **Ctrl-C tears down both.** It's just an orchestrator around `bun run dev` + `tool/run_dev.sh`.

**App only** (when the backend is already running, or you don't need data):

```bash
cd apps/mobile-flutter
./tool/run_dev.sh
```

`tool/run_dev.sh` does everything for the app:

1. Mirrors the app to `/tmp/kallo-flutter` (out of iCloud — see below).
2. Boots / reuses an iOS Simulator.
3. Reads dev Supabase creds from a `.env.local` (the repo root, or a sibling worktree).
4. Runs `flutter run` with the **dev** `--dart-define`s (localhost API + dev Supabase).

Then use the live keys in that terminal: **`r`** hot reload · **`R`** hot restart · **`q`** quit.

### Editing during a session

The app runs from `/tmp/kallo-flutter`, so hot reload watches **that** copy. Edit files there while iterating, then sync your changes back into the repo before committing:

```bash
./tool/run_dev.sh back        # rsync /tmp/kallo-flutter -> apps/mobile-flutter
git status                    # review, then commit
```

(If you prefer editing in the repo, re-run `./tool/run_dev.sh` to re-mirror and cold-start.)

### Overrides

`run_dev.sh` honours these env vars:

| Var | Default | Purpose |
|-----|---------|---------|
| `WORK` | `/tmp/kallo-flutter` | working-copy dir |
| `API_BASE_URL` | `http://localhost:3000` | backend the app calls |
| `NHAM_ENV_FILE` | auto-discovered | path to a `.env.local` with the Supabase creds |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | from `.env.local` | set to skip the `.env.local` lookup |
| `GOOGLE_WEB_CLIENT_ID` / `GOOGLE_IOS_CLIENT_ID` | from `.env.local`, else empty | native Google sign-in client IDs (empty ⇒ Google button disabled, app still boots) |
| `POSTHOG_KEY` / `SENTRY_DSN` | empty | product analytics / crash reporting (empty ⇒ both are no-ops); see [`docs/MONITORING.md`](../../../docs/MONITORING.md) |
| `SIM_UDID` | a booted sim, else auto | target simulator |

## The iCloud codesign caveat

This repo lives under `~/Documents`, which iCloud stamps with a `com.apple.provenance`
extended attribute. `codesign` rejects the Flutter framework with:

```
Flutter.framework/Flutter: resource fork, Finder information, or similar detritus not allowed
```

…**even for a Simulator build.** Clearing the xattr in place doesn't stick (it's re-applied on
copy). The fix is to build from a location iCloud doesn't manage, i.e. `/tmp`. `run_dev.sh` and
the [release lanes](./releasing.md) all build from a `/tmp` mirror for this reason.

## Environment config

Runtime config comes from compile-time `--dart-define`s, read in
[`lib/services/env/env.dart`](../../mobile-flutter/lib/services/env/env.dart). Required: `SUPABASE_URL`,
`SUPABASE_ANON_KEY`, `API_BASE_URL` (defaults to `http://localhost:3000`). Optional:
`POSTHOG_KEY`, `POSTHOG_HOST` (defaults to the EU cloud), `SENTRY_DSN` (crash reporting — see
[`docs/MONITORING.md`](../../../docs/MONITORING.md); empty ⇒ off), `GOOGLE_WEB_CLIENT_ID` / `GOOGLE_IOS_CLIENT_ID` (native
Google sign-in — empty disables the Google button without blocking startup), and
`REVENUECAT_APPLE_API_KEY` / `REVENUECAT_GOOGLE_API_KEY` (RevenueCat public SDK keys for
in-app subscriptions — the platform key is picked per-OS in
[`lib/services/billing/purchases_service.dart`](../../mobile-flutter/lib/services/billing/purchases_service.dart);
release-capable keys must use the matching `appl_` / `goog_` prefix, while
`test_` is accepted only in debug builds; secret-looking or wrong-platform keys
are rejected before SDK configuration. When the current platform's key is empty the purchases service reports
`purchasesAvailable = false` and the paywall renders a graceful "unavailable" state, so a
dev build without RevenueCat config still boots), and `KALLO_BETA` (`true` only in the separate
[Kallo Beta](./releasing.md#kallo-beta-a-second-app-on-the-same-phone) app).

> **Native Google sign-in setup.** `GOOGLE_WEB_CLIENT_ID` is the Google Cloud **Web**
> OAuth client ID, passed to `google_sign_in` as `serverClientId` on Android and used by
> the web app. `GOOGLE_IOS_CLIENT_ID` is the **iOS** client ID; its reversed form
> (`com.googleusercontent.apps.…`) must be set as a URL scheme in
> [`ios/Runner/Info.plist`](../../mobile-flutter/ios/Runner/Info.plist).
>
> **Both** must be listed in the Supabase Google provider's **Authorized Client IDs**,
> comma-separated, on *both* dev and prod projects — that list is what verifies the ID
> token's `aud` claim. iOS drops `serverClientId` (2026-09-10) so its token is audienced
> to the iOS client instead of the Web one; asking for a server client is also what
> requests offline access, which is the grant behind Google's "you shared data with this
> app" mail on every sign-in. Removing the iOS client ID from that Supabase list breaks
> iOS Google sign-in outright. Android needs the
> debug **SHA-1** registered on an Android OAuth client (package `fit.kallo.app`);
> no Firebase / `google-services.json`.

| Environment | API_BASE_URL | Supabase |
|-------------|--------------|----------|
| **dev** (sim) | `http://localhost:3000` | dev project (`jqgmcnlfxzzhrvrzpoye…`) |
| **prod** (TestFlight/App Store) | `https://kallo.fit` | `https://kallo.fit/api/supabase-proxy` (proxied to the prod project `oudpzhfzirgjbhrzcett…`) |

Prod auth rides the Cloud Run host's `/api/supabase-proxy` route instead of
`supabase.co` directly, because some VN ISPs blackhole the Supabase Cloudflare
edge (the anon key is unchanged; only the URL differs). Dev still talks to the
dev project directly. To exercise the proxy locally, run the Next.js dev server
and point the app at it:

```sh
SUPABASE_URL=http://localhost:3000/api/supabase-proxy \
SUPABASE_ANON_KEY=<dev publishable key> ./tool/run_dev.sh
```

The dev values live in your `.env.local` (`NEXT_PUBLIC_SUPABASE_URL` /
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`); prod values are baked into the [release lane](./releasing.md).
These are all client-public values (the Supabase key is a publishable key).

## Backend

The app calls the `/api/v1` REST + SSE surface. Without it running you'll see
"Unable to load today's meals" (the app still boots and auth still works). Start the Next.js
dev server on `localhost:3000` from this checkout:

```bash
bun run dev
```

On a **physical device** (not the sim) point `API_BASE_URL` at your machine's LAN IP, e.g.
`http://192.168.1.20:3000`. The Info.plist already allows local cleartext via
`NSAllowsLocalNetworking`.

Email sign-in is by code, and the email form loads `<API_BASE_URL>/auth/turnstile` in a web
view for its Turnstile token. With no `TURNSTILE_SITE_KEY` in the dev server's env the page
tells the app to send without one. To exercise the widget, set Cloudflare's test keys in
`.env.local` (see `.env.example`); they work on `localhost` and a LAN IP alike. The code arrives
by email only when the dev server can send mail (`docs/EMAIL.md` → "Local development").

## Checking layouts at iPhone Duo's window sizes

Two tools, and neither needs Xcode 27 on your Mac.

**The pose suite** renders the real router, shell and screens against a fake API at every
window iPhone Duo hands an app, plus a classic phone both ways up, and fails on any layout
exception. It runs with the ordinary tests:

```bash
cd apps/mobile-flutter
flutter test test/shell/poses
```

To look at the result, ask it for PNGs (one per screen and window, about a minute for all
of them):

```bash
flutter test test/shell/poses --update-goldens --dart-define=DUO_OUT=/absolute/output/dir
```

`DUO_OUT` must be an absolute path. The images are for review and are never committed or
compared. Add `--dart-define=POSE_LOCALE=vi` to render in Vietnamese, strings and fixture
meals both; `pose_gallery_test.dart` then still fails on a layout exception, while the
cases that open something by its English name fail at that step. Windows are named in `test/shell/poses/harness/poses.dart`, beside the boot and
`resize` helpers the other window tests share. Screens are the list at the top of
`pose_gallery_test.dart`, and each entry carries its own steps to open it and what to
measure. Add to the end of either list: the renders depend on the order the cases run in.
The gallery runs as an iPhone (`TargetPlatformVariant`), so sign-in shows "Continue with
Apple"; on a Mac the harness loads the system font, and the Apple mark draws. With
`DUO_OUT` the images carry real shadows: a plain test run paints every shadow as a solid
slab, and the gallery turns that off while it renders.

**The simulator tour** shows what only iOS draws: the status column, the Dynamic Island,
the fold. `.github/workflows/ios-duo-sim.yml` builds `test/shell/poses/sim/sim_tour_main.dart`
(the same fixtures as the pose suite, as an app) on GitHub's `xcode-27` runner, which
ships Xcode 27.1 and the iPhone Duo simulator, then closes, opens, half-folds and turns
the simulated phone and uploads two pictures of each screen in each pose: the display's
own pixels (`<pose>/<screen>.png`) and the device with its frame around it
(`<pose>/framed/<screen>.png`). A route written `/onboarding@5` opens the wizard on its
fifth screen. Run it from the Actions tab ("iOS Duo simulator"). It runs twice, side by
side, once in English and once in Vietnamese (the script writes the language to
`duo_locale.txt` beside the route), and takes about an hour. Each language has two
artifacts: `duo-sim-tour-<en|vi>` with everything, and `duo-sim-framed-<en|vi>` with only
the framed shots and the classic iPhone's. The simulator
has two displays, so a screenshot needs `--display=1` (outer) or `--display=3` (inner).
No command opens or folds the simulated phone, so the job clicks Device Hub's pose
buttons; if Apple moves them, the `desktop-*.png` files in the artifact show where they
went. Device Hub now and then drops a rotate click, so after every fold or turn the
job reads the window's size from the app and clicks rotate again when the shape is wrong;
a pose that still will not turn fails the job. Device Hub's own screenshot button saves the display without the frame, so the
framed picture is a crop of the desktop: the job sets the desktop to 1920x1080, puts
Device Hub in full screen and zooms in first, which draws the device about 900 points
wide.

## Push notifications on Android

iOS talks to APNs directly. Android has no background push of its own, so the app uses
Firebase Cloud Messaging through one library, `firebase-messaging`. There is no
`google-services.json`: `android/app/build.gradle.kts` writes the same four string resources
when `KALLO_FIREBASE_ANDROID_API_KEY` is set at build time. Without the key the app still
builds and runs, push is off, and the notification prompt never shows.

The key is in the Firebase console: project `cal-487315` → Project settings → the Android app
`fit.kallo.app`. Set it before the build:

```bash
export KALLO_FIREBASE_ANDROID_API_KEY=…
flutter run -d emulator-5554 --dart-define=API_BASE_URL=http://10.0.2.2:3000 …
```

The emulator image needs Google Play services (`google_apis`). The app gets a token once it is
signed in and notifications are allowed; the prompt comes after the first saved meal. Read the device's token from a debug build with
`adb shell run-as fit.kallo.app cat shared_prefs/com.google.android.gms.appid.xml`, then send it
an FCM HTTP v1 message in the shape `docs/NOTIFICATIONS.md` describes. A swiped-away app still
gets pushes. A force-stopped one gets none until it is opened again, so don't test "app killed"
with `am force-stop`.

The code is in `android/app/src/main/kotlin/fit/kallo/app/push/`, and
`test/android/push_wiring_test.dart` holds it to the Dart and iOS sides. Six things there look
removable and are not:

- **The app draws every notice.** Messages carry only `data`, so `PushMessagingService` runs
  even when the app is closed, and can add the avatar and the buttons.
- **The prompt marker is a file in `noBackupFilesDir`.** Android would show the permission
  prompt a second time after a "no". The marker stops that, and it stays out of backups so a
  restored phone is asked once for itself.
- **`MainActivity.onCreate` drops the tap when it has saved state.** Android recreates the
  activity with the intent that first started it. Without this, opening Kallo from recents
  would jump to an old notification again. `PushTap.take` covers the other case, a relaunch
  from the recents list.
- **A person's notice publishes a shortcut, then withdraws it.** Android 11 and later show the
  sender's avatar on a collapsed notice only when it belongs to a conversation shortcut. Left
  published, the shortcut would list that person in the launcher's long-press menu.
- **Every notice sets a group.** Android bundles four or more ungrouped notices, and a tap on
  that bundle opens Today and clears them all, whichever line was tapped.
- **"That was everything" is left off on Android 7 to 9.** The button calls `kallo.fit` from native
  code, `kallo.fit` accepts only TLS 1.3, and Android's own HTTP client has that from Android 10
  on. The app itself is fine there, because Dart brings its own TLS. Seen on an Android 8.1
  emulator: the request ended in `TLSV1_ALERT_PROTOCOL_VERSION`.

## Gotchas

### Gotcha: blank white/black screen on the simulator

The app launches, `flutter:` logs stream (Supabase init, localization), the process is alive — but the screen is **blank**. Two distinct causes, both bit us hard once:

1. **`flutter run` detached.** A **debug** build only renders while `flutter run` is attached. It quits on stdin EOF and detaches the engine → blank window. This happens whenever the app is launched **without an attached `flutter run`**:
   - cold-launching the installed app with `xcrun simctl launch …` after `flutter run` exited, or
   - running `run_dev.sh` / `flutter run` **headlessly** (an agent, CI, `… &`, a pipe) where stdin is closed.

   **Fix:** keep `flutter run` attached. `run_dev.sh` now auto-detects a non-TTY stdin and holds it open so it stays attached; interactively, just leave the `flutter run` terminal running. Never verify via `simctl launch` alone — screenshot the **attached** session.

2. **A native plugin not migrated to the UIScene lifecycle.** This app's iOS shell uses Flutter's new scene template (`ios/Runner/SceneDelegate.swift` = `FlutterSceneDelegate`, implicit-engine `AppDelegate`). A plugin that still uses the old `UIApplicationDelegate` launch lifecycle can break the Flutter view's compositing → blank app even while attached, with a log line like `Plugin FLT…Plugin uses deprecated application lifecycle events … UIScene lifecycle support`. We hit this historically with an **older `google_sign_in`** when it was unused. Native Google sign-in is now back on **`google_sign_in` v7** (`google_sign_in_ios` 6.3.0), which **does** support the UIScene lifecycle — it renders fine here. The lesson still stands: **don't add a native iOS plugin without confirming it supports the UIScene lifecycle**, or you'll get a blank screen.

### Gotcha: CocoaPods breaks after a Ruby bump

Installing other Homebrew tools (e.g. `brew install fastlane`) can bump Homebrew Ruby and
orphan CocoaPods' native `ffi` gem:

```
CocoaPods is installed but broken. Skipping pod install.
```

Fix:

```bash
brew reinstall cocoapods
```

Let **Flutter** drive `pod install` (it runs it as part of the build) rather than calling
`pod` directly.

### Stale `Generated.xcconfig`

`ios/Flutter/Generated.xcconfig` is generated per build and is gitignored. If you copy the app
around, an old one can point `FLUTTER_APPLICATION_PATH` at the wrong directory or carry stale
`--dart-define`s. `flutter clean` + a fresh `flutter build`/`flutter run` regenerates it.
`run_dev.sh` excludes the ephemeral build dirs when mirroring to avoid this.
