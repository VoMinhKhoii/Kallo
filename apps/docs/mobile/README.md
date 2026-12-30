# Kallo Mobile — Docs

Documentation for the Kallo mobile client:

| App | Path | Stack | Status |
|-----|------|-------|--------|
| **Flutter** | [`apps/mobile-flutter`](../../mobile-flutter) | Flutter 3.47, Riverpod, go_router, Supabase | [Kallo Beta on TestFlight](./releasing.md#choose-the-app-before-building) · `com.khoivo.nham.beta` |

The app talks to the **same** backend (`/api/v1` REST + SSE) and the same Supabase project as the web app.

> An earlier React Native / Expo port (`apps/mobile`) was removed once the Flutter app reached parity.

## Contents

- **[development.md](./development.md)** — run the app locally on the iOS Simulator, the dev loop, env config, gotchas.
- **[releasing.md](./releasing.md)** — build + ship to TestFlight (fastlane, signing, App Store Connect API key, export compliance).
- **[releasing-android.md](./releasing-android.md)** — build the signed Play bundle and the Play Console steps.
- **[architecture.md](./architecture.md)** — project structure, stack, state/navigation/data layers, web parity, and how layouts adapt to iPhone Duo's windows.
- **[today-widget.md](./today-widget.md)** — the home-screen "Today" widget on iOS and Android: data flow, the dial port, themes, testing it on the Simulator and the emulator.

## TL;DR

```bash
# Whole stack — backend (:3000) + app on the simulator, one command (repo root)
bun dev:mobile

# App only (backend already running, or no data needed)
cd apps/mobile-flutter && ./tool/run_dev.sh

# After verifying the change on the remote Kallo Beta branch
gh workflow run ios-testflight.yml --ref build/ios-kallo-beta -f profile=kallo_beta
```

> ⚠️ A checkout under an iCloud-synced folder (such as `~/Documents`) breaks iOS codesign
> from inside the working tree. Builds run from a `/tmp` mirror — `run_dev.sh` and the
> fastlane lanes handle this automatically. See [development.md](./development.md#the-icloud-codesign-caveat).
