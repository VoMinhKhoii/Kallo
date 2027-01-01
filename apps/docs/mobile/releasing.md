# Mobile — Releasing to TestFlight

## Choose the app before building

TestFlight hosts two separate apps. For a beta or TestFlight request, ship **Kallo Beta**.
Installing a TestFlight build of regular Kallo replaces the App Store install on that phone.

| Destination | Build from | Profile | Bundle ID |
|---|---|---|---|
| Kallo Beta, internal testing | `build/ios-kallo-beta` | `kallo_beta` | `com.khoivo.nham.beta` |
| Kallo, explicitly requested release candidate | Approved release ref | `app_store_release` | `com.khoivo.nham` |

First put the requested change on `build/ios-kallo-beta` and verify the remote commit includes it.
Run the workflow on that branch, even if your working copy is on a feature branch.

```bash
gh workflow run ios-testflight.yml --ref build/ios-kallo-beta -f profile=kallo_beta
```

The workflow defaults to Kallo Beta and checks the checkout before signing. If it lacks
`ios/Flutter/Beta.xcconfig`, use the beta branch. Never switch profiles to make the build pass.
Fastlane checks the selected bundle ID before contacting Apple and checks the exported IPA again
before upload. Each app has its own build numbers.

Confirm the version and build in **Kallo Beta → TestFlight** and verify the internal group can
install it before reporting delivery. Kallo Beta stays internal. Submitting regular Kallo for
App Review requires separate owner approval.

## One-time setup

### 1. Apple Developer membership
You need the paid Apple Developer Program (already in place — the earlier RN port shipped to TestFlight).

### 2. App Store Connect API key
Auth is via an App Store Connect **API key** (not interactive Apple login).

1. App Store Connect → **Users and Access** → **Integrations** → **App Store Connect API** → **Team Keys**.
2. First time: the Account Holder clicks **Request Access** to enable the API.
3. **Generate API Key** with the **App Manager** role (enough for TestFlight).
4. Download the `AuthKey_XXXXXXXXXX.p8` — **downloadable once**.
5. Note the **Key ID**, the **Issuer ID** (top of the page), and your **Team ID**
   (developer.apple.com → Membership).

Place the key where fastlane looks for it (never commit it):

```bash
mkdir -p ~/.appstoreconnect/private_keys
mv ~/Downloads/AuthKey_*.p8 ~/.appstoreconnect/private_keys/AuthKey_<KEY_ID>.p8
chmod 600 ~/.appstoreconnect/private_keys/*.p8
```

The Key ID / Issuer ID / Team ID are baked into the `Fastfile` (they're useless without the
`.p8`) and can be overridden via `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_TEAM_ID`, `ASC_KEY_FILEPATH`.

## Regular Kallo app identity

- **Bundle id:** `com.khoivo.nham` — intentionally the **same as the earlier RN port**, so the Flutter
  build appears as a new build of the existing App Store Connect record (App id `6775761392`),
  with the same testers. (The Flutter project's original `com.nham.kalloMobile` was changed for this.)
- **Marketing version:** set by `--build-name` in the Fastfile's `beta` lane; keep `pubspec.yaml`'s
  `version:` and the two Dart constants (`kAppVersion` in
  `lib/features/settings/screens/about_section.dart`, `_appVersion` in
  `lib/features/feedback/screens/feedback_screen.dart`) in sync. Bump them together before each new
  App Store version: a build only attaches to the version it is stamped with, and a version that is
  live takes no more builds.
- **App Review sign-in:** email sign-in is code-only, but a reviewer cannot read the demo account's
  mailbox, so that one address (`kAppReviewEmail`, matching App Store Connect's App Review
  Information) gets a password field. Change them together, and keep the auth proxy's password
  grant ungated while reviews use this account.

## Kallo Beta (a second app on the same phone)

iOS keeps one app per bundle id, so a TestFlight build of `com.khoivo.nham` replaces the App Store
install. Kallo Beta is a separate app, `com.khoivo.nham.beta`, with its own App Store Connect record.
It goes to TestFlight only and is never submitted for review. A release candidate is still a build of
`com.khoivo.nham`.

Beta talks to the production backend, so it shows the same account and meals as the App Store app.

| | Kallo | Kallo Beta |
|---|---|---|
| Build profile (`KALLO_BUILD_PROFILE`) | `app_store_release` | `kallo_beta` |
| Bundle id (`ASC_APP_IDENTIFIER`) | `com.khoivo.nham` | `com.khoivo.nham.beta` |
| Name, icon, App Group, URL scheme | `ios/Flutter/App.xcconfig` | `ios/Flutter/Beta.xcconfig` |
| Sign-in, account linking | Apple, Google, email | the same |
| Push, purchases, invite links | on | off |

The lane passes `Beta.xcconfig` to `xcodebuild archive`, where it overrides `App.xcconfig` in every
target, and sets the `KALLO_BETA` dart-define (`Env.isBeta`). A mismatched profile and bundle id stops
the lane before it builds.

Push stays off because the server sends to one APNs topic, `APNS_BUNDLE_ID`, and a Beta token
registered there can never be delivered to.

Sign-in needs two entries in the prod Supabase auth config: `com.khoivo.nham.beta` in the Apple
provider's client IDs, because Apple's token names the app that asked for it, and
`nham-beta://auth-callback` in the redirect URLs, for account linking. Apple gives one team the same
user id in all its apps, so both apps reach the same account. Google uses Kallo's iOS client. Beta does
not send Apple's authorization code to the server, which can only exchange codes issued to
`com.khoivo.nham`, so deleting an account in Beta leaves Beta's own Apple authorization in place.

One-time Apple setup, before the first build:

1. Apple Developer → Identifiers → App Groups → **+** → `group.com.khoivo.nham.beta`.
2. Identifiers → **+** → three App IDs: `com.khoivo.nham.beta` (Push Notifications, Communication
   Notifications, Sign in with Apple, Associated Domains, App Groups),
   `com.khoivo.nham.beta.NotificationService` (none) and `com.khoivo.nham.beta.TodayWidget` (App
   Groups). Both App Groups entries tick `group.com.khoivo.nham.beta`. Beta shares
   `Runner.entitlements` with Kallo, so its App ID needs the same capabilities even for the features
   it turns off.
3. App Store Connect → Apps → **+** → New App → "Kallo Beta", bundle id `com.khoivo.nham.beta`. The
   API cannot create an app record. Then add an internal testing group under TestFlight.
4. From `apps/mobile-flutter/ios`, with `MATCH_GIT_URL` / `MATCH_PASSWORD` exported:
   `ASC_APP_IDENTIFIER=com.khoivo.nham.beta bundle exec fastlane match appstore`. CI fails at `match`
   until this has run.

## Production config

The `beta` lane injects the **prod** backend via `--dart-define` (mirrors the RN EAS "production"
profile — all client-public values):

- `API_BASE_URL=https://kallo.fit` — mobile must traverse Cloudflare; the raw
  `run.app` origin requires a private header the app does not carry.
- `SUPABASE_URL=<API_BASE_URL>/api/supabase-proxy` — auth is proxied through Cloud Run because
  some VN ISPs blackhole the supabase.co Cloudflare edge (prod project stays `oudpzhfzirgjbhrzcett…`)
- `SUPABASE_ANON_KEY=sb_publishable_…`
- `GOOGLE_WEB_CLIENT_ID` / `GOOGLE_IOS_CLIENT_ID` — native Google sign-in (baked into the
  Fastfile defaults; the iOS client ID's reversed form is also the URL scheme in
  `ios/Runner/Info.plist`).
- `REVENUECAT_APPLE_API_KEY` — Kallo's client-public RevenueCat iOS SDK key,
  supplied by `KALLO_REVENUECAT_APPLE_API_KEY` for release builds.
  Release builds require the `appl_` prefix and reject RevenueCat secret-key
  prefixes (`sk_` / `atk_`); `test_` keys are only for explicitly configured
  local Test Store builds.

Override via `NHAM_API_BASE_URL`, `NHAM_SUPABASE_URL`, `NHAM_SUPABASE_KEY`,
`NHAM_GOOGLE_WEB_CLIENT_ID`, `NHAM_GOOGLE_IOS_CLIENT_ID`.

> **Deploy order:** the `/api/supabase-proxy` route must be live on the Cloud Run
> service before a build ships, or that build cannot authenticate at all. To cut a
> build against supabase.co directly, set `NHAM_SUPABASE_URL`.

## How signing works (and why it's shaped this way)

The lane does **manual distribution signing scoped to the `Runner` target only**:

1. `cert` + `get_provisioning_profile` (via the API key) create an **Apple Distribution**
   certificate and an **App Store** provisioning profile (`com.khoivo.nham AppStore`) into an
   **isolated keychain** (`nham-ci.keychain-db`) — no GUI prompts.
2. `flutter build ios --release --no-codesign --dart-define=…` compiles Dart with the prod
   defines (the build phase doesn't need a cert this way).
3. `update_code_signing_settings(targets: ["Runner"])` sets manual signing **on Runner only**.
4. `xcodebuild archive` → `xcodebuild -exportArchive` (with `ios/ExportOptions.plist`) →
   `upload_to_testflight`.

Two hard-won reasons it's not simpler:

- **Don't apply a profile globally.** Passing `PROVISIONING_PROFILE_SPECIFIER` as a global
  xcodebuild setting makes every Pod/SwiftPM dependency target fail with
  *"X does not support provisioning profiles."* Scope it to `Runner`.
- **Don't use `-allowProvisioningUpdates` automatic signing here.** It requests an *iOS App
  Development* profile, which needs a registered device (*"your team has no devices"*). Manual
  distribution signing avoids that.

Also: the archive **builds from a `/tmp` mirror** for the same [iCloud codesign reason](./development.md#the-icloud-codesign-caveat) as dev.

### Push notifications (APNs) — what CI cannot do for you

Push is direct-to-APNs (no Firebase). Three facts about the signing shape above matter:

- `ios/Runner/Runner.entitlements` sets `aps-environment` to **`$(APS_ENVIRONMENT)`**, and the
  Runner target's build settings pin it per configuration: `development` for Debug/Profile,
  `production` for Release. Under **manual** signing the literal is embedded and checked against
  the profile, so a hardcoded `development` fails every App Store export — never hardcode it.
  `test/ios/push_entitlement_test.dart` guards this.
- **The capability must be enabled on the App ID by a human**: Apple Developer → Identifiers →
  `com.khoivo.nham` → Push Notifications. Nothing in the lane or the workflow touches
  capabilities.
- **Then regenerate the match profile locally** — CI fetches match **read-only** and can never
  mint or update a profile, so the stored `match AppStore com.khoivo.nham` predates the
  entitlement until you run, from `apps/mobile-flutter/ios` with `MATCH_GIT_URL` /
  `MATCH_PASSWORD` exported: `bundle exec fastlane match appstore --force`. A profile without
  `aps-environment` fails codesign with *"Provisioning profile doesn't include the
  aps-environment entitlement."*

**Sender avatars (communication notifications)** add a second bundle, the notification service
extension `com.khoivo.nham.NotificationService` (`ios/NotificationService/`, embedded in Runner),
and one more capability. One-time, by a human, before the next TestFlight build:

1. Apple Developer → Identifiers → `com.khoivo.nham` → enable **Communication Notifications**.
   The entitlement is already in `Runner.entitlements`; a profile without it fails codesign.
2. Identifiers → **+** → App ID `com.khoivo.nham.NotificationService` (no capabilities needed).
3. From `apps/mobile-flutter/ios`, with `MATCH_GIT_URL` / `MATCH_PASSWORD` exported:
   `bundle exec fastlane match appstore --force`. The Matchfile now lists both bundle ids, so this
   regenerates the app's profile (new capability) and mints the extension's. CI stays read-only
   and fails at `match` until this has run.

The lane signs each target with its own profile, and `ExportOptions.plist` maps both.
`test/ios/communication_notification_test.dart` guards the wiring. Debug builds sign the
extension automatically with the same team.

To see the avatar without a device: `xcrun simctl push` (or dragging an `.apns` file onto the
Simulator) **skips the service extension**, so it always shows the plain banner and proves nothing
about the avatar. A real **sandbox** push to the Simulator does run it (verified 2026-10-12,
iPhone 17 Pro Max / iOS 26.3): sign it with the sandbox-only key "Kallo APNs Dev"
(`NDD7LX9P38`, team-scoped) and send it to the Simulator's own device token.

Server side, the backend needs an **APNs auth key** (Apple Developer → Keys → enable APNs;
download the `.p8` once) as `APNS_KEY_P8`, `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_BUNDLE_ID`, and
`APNS_PRODUCTION`. Development-signed Xcode builds use the **sandbox** host; Ad Hoc, TestFlight and
App Store builds (distribution signing) use **production**; since dev builds point at the dev backend, set
`APNS_PRODUCTION` per backend environment. The Simulator can receive **sandbox** pushes on supported
hosts (Xcode 14+, iOS 16+, Apple silicon or T2, macOS 13+); verify production delivery and
device-specific behavior on a physical device.

### Home-screen widget (App Group) — what CI cannot do for you

The widget adds a third bundle, the WidgetKit extension
`com.khoivo.nham.TodayWidget` (`ios/TodayWidget/`, embedded in Runner), and an **App Group**
the app and the widget share (`group.com.khoivo.nham`). One-time, by a human, before the next
TestFlight build:

1. Apple Developer → Identifiers → the **App Groups** filter → **+** → App Group, description
   "Kallo widget", identifier `group.com.khoivo.nham`.
2. Identifiers → `com.khoivo.nham` → enable **App Groups** → Configure → tick
   `group.com.khoivo.nham` → Save. The entitlement is already in `Runner.entitlements`; a profile
   without it fails codesign.
3. Identifiers → **+** → App ID `com.khoivo.nham.TodayWidget` → enable **App Groups** → Configure
   → tick `group.com.khoivo.nham` → Save (`TodayWidget.entitlements` carries it).
4. From `apps/mobile-flutter/ios`, with `MATCH_GIT_URL` / `MATCH_PASSWORD` exported:
   `bundle exec fastlane match appstore --force`. The Matchfile now lists all three bundle ids, so
   this regenerates the app's profile (new capability) and mints the widget's. CI fails at `match`
   until this has run.

The lane signs the widget with its own profile and `ExportOptions.plist` maps it;
`test/ios/today_widget_test.dart` guards the wiring. Debug builds sign it automatically with the
same team. The widget needs iOS 17 (its deployment target); on iOS 15–16 the app runs as before and
the widget is simply not offered. How the widget works and how to test it:
[today-widget.md](./today-widget.md).

### Invites and email buttons (Universal Links / App Links)

The mobile listener handles invitations and six exact HTTPS paths on `kallo.fit`.
Both `/en` and `/vi` support `/dashboard` (Today), `/logging` (Log), and
`/circle` (Circle). Desktop browsers and phones without a handler keep the
localized web page and its sign-in flow. The app keeps the account language.
The logger opens above the current tab, or Today on a cold start. A signed-out
visitor can sign in to continue. Back cancels that request. Onboarding and pending
invitations keep their normal priority.

- **Web**: `kallo.fit/.well-known/apple-app-site-association` and
  `kallo.fit/.well-known/assetlinks.json` (`app/.well-known/`), built from
  `lib/app-links/associations.ts`: the iOS app id, the Play package `fit.kallo.app`, its two
  signing-cert SHA-256s (Play app signing + our upload key), invite prefixes and exact paths.
- **iOS**: `applinks:kallo.fit` in `Runner.entitlements`. The App ID `com.khoivo.nham` has the
  **Associated Domains** capability (enabled 2026-11-27) and the match profile was regenerated
  with it. A profile without it fails codesign.
- **Android**: the `autoVerify` intent filter in `AndroidManifest.xml` uses `pathPrefix`
  for invitations and `path` for each email destination. Android checks `assetlinks.json` at install. A
  new signing key (or a new package) must be added to `ANDROID_CERT_SHA256`, or links open in
  the browser.

Both apps set Flutter's own deep linking off (`FlutterDeepLinkingEnabled`,
`flutter_deeplinking_enabled`): `app_links` listeners route every link, and go_router would
otherwise get `/en/invite/<slug>` too and show the error screen.

**Rollout order.** Release the mobile builds with the new listener before publishing
the expanded Apple association. Older iOS builds with the same entitlement can pick
up the new paths and open Kallo without navigating to the correct tab. The association cannot
distinguish those versions. Allow for adoption and [Apple's CDN and device caches](https://developer.apple.com/documentation/technotes/tn3155-debugging-universal-links).
Older Android builds keep the new destinations on the web until the manifest update is installed.
The Android signing statement stays the same. Test all six links from an external app
on signed builds, cold and warm. Verify that Today and Circle switch tabs and that
Back from Log returns to the previous tab.

Checks: on iOS, long-press a link in Notes → "Open in Kallo"; Apple's cached copy is at
`https://app-site-association.cdn-apple.com/a/v1/kallo.fit`. On Android,
`adb shell pm get-app-links fit.kallo.app` shows `kallo.fit: verified`; before the web is
deployed, `adb shell pm set-app-links-user-selection --user cur --package <pkg> true kallo.fit`
lets you test the routing.

## Voice input and App Privacy

Before distributing the first build with meal dictation, update
[App Privacy](https://developer.apple.com/app-store/app-privacy-details/) in
App Store Connect. Declare User Content → Audio Data, optional, linked to the
account, for app functionality and accuracy evaluation (analytics), with no
tracking. Include the meal text under the existing content and health
disclosures. A user can opt in to a review sample retained for up to seven days,
so the ephemeral processing exception cannot cover the feature. Confirm that
the policy explains the US processor and deletion. In Review Notes describe
paid access and give the reviewer a paid test account through the usual secure
channel. Test permission denial, cancellation and Settings → Preferences on a
physical device. See [Meal dictation](../../../docs/VOICE.md).

## Export compliance

`ios/Runner/Info.plist` sets `ITSAppUsesNonExemptEncryption = false` — Kallo uses only standard
HTTPS/TLS (API + Supabase auth), which is exempt. This makes App Store Connect **skip** the
encryption + France export-compliance questionnaire on every build.

> Builds uploaded **before** this flag was added (e.g. the very first 1.0.0 (4)) still prompt
> once in TestFlight — answer **No** to "available in France" to clear that build without
> uploading documentation. New builds won't ask.

## Local TestFlight build

The `validate`, `signing` and `beta` lanes require a matching profile and bundle ID before
they contact Apple. From the beta branch with signing configured, set both for the session.

```bash
cd apps/mobile-flutter/ios
export KALLO_BUILD_PROFILE=kallo_beta ASC_APP_IDENTIFIER=com.khoivo.nham.beta
bundle exec fastlane ios validate
bundle exec fastlane ios beta
```

The lane name `beta` means TestFlight for either app. An approved regular Kallo release
candidate needs the matching release ref, profile and bundle ID in the table above.
A checkout containing `Beta.xcconfig` rejects regular Kallo builds even if a previous session
left the release variables set.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `resource fork … detritus not allowed` | iCloud xattr; build from `/tmp` (the lanes already do). |
| `CocoaPods is installed but broken` | Ruby bump orphaned `ffi`; `brew reinstall cocoapods`. |
| `X does not support provisioning profiles` | A profile/identity was applied globally; scope signing to the `Runner` target only. |
| `your team has no devices … iOS App Development profile` | Automatic signing chose a dev profile; use manual distribution signing (the `beta` lane does). |
| `No profiles for 'com.khoivo.nham' were found` | Set the [local build variables](#local-testflight-build) and run `bundle exec fastlane ios signing`. If the match repo is empty, seed it with `bundle exec fastlane match appstore`. |
| Build stuck "Missing Compliance" in TestFlight | Pre-flag build; answer the encryption/France prompt once, or ship a new build (flag is set). |
| `latest_testflight_build_number` auth fails | Check the `.p8` path and Key/Issuer IDs, then run [local validation](#local-testflight-build). |

## CI (GitHub Actions)

`.github/workflows/ios-testflight.yml` runs `fastlane ios beta` on GitHub's `xcode-27` runner
(macOS 27, arm64) with Xcode 27.1 selected and Flutter 3.47.9. It runs on a
**manual trigger only** (Actions → iOS TestFlight → Run workflow).
Choose the ref and profile [for the intended app](#choose-the-app-before-building). Signing comes from
[`fastlane match`](https://docs.fastlane.tools/actions/match/): certs + the App Store profile
live **encrypted in a private git repo** and are fetched **read-only** in CI, so a fresh runner
never mints a new certificate (which would burn Apple's cert cap). The `signing` lane uses match;
`ExportOptions.plist` and the lane both reference the profile name `match AppStore <bundle ID>` for each target.

The build links against the iOS 27.1 SDK. iPhone Duo shows an app built with an older SDK centred
on its inner display with empty space around it, and an app built with 27.1 across the whole
display ([Apple](https://developer.apple.com/iphone-duo/prepare/)). The Duo layouts in the app
(architecture.md, "Window layout") need that full display. Xcode is pinned to 27.1 even
though the image also carries 27.2, so the SDK changes only in a reviewed commit. To move it, change
`runs-on` and `xcode-version` in this workflow and in `ios-release-build-check.yml` together.

`.github/workflows/ios-release-build-check.yml` (manual) runs the same toolchain without signing
or uploading: it installs the locked fastlane, runs `flutter build ios --release --no-codesign`,
and fails unless the built app's `DTSDKName` is the iOS 27.1 SDK. It needs no secrets. Run it
after a Flutter or Xcode bump, before the first TestFlight build on the new toolchain.

The job installs fastlane from the committed `apps/mobile-flutter/ios/Gemfile.lock` with
`BUNDLE_FROZEN=true`, so every gem version and checksum is pinned, and a missing or stale lock
fails the job instead of resolving fresh gems. The signing secrets are set only on the steps that
read them, never on the gem install. To bump fastlane, edit the version in the `Gemfile` and run
`bundle lock --update` with Bundler 2.6 or newer (it keeps the `CHECKSUMS` section), then
`bundle-audit check --update`; the PR's Dependency Review check fails on a vulnerable gem.
Dependabot opens these bumps as lockfile PRs.

### One-time setup

1. **Create a private "match" repo** (e.g. `VoMinhKhoii/nham-ios-certs`) — empty is fine.
2. **Seed it locally** from the app dir, authenticating with the same ASC API key:
   ```bash
   cd apps/mobile-flutter/ios
   export MATCH_GIT_URL=https://github.com/<you>/nham-ios-certs.git
   export MATCH_PASSWORD=<pick a strong passphrase>   # encrypts the repo
   bundle install
   bundle exec fastlane match appstore                 # creates + stores cert + profile
   ```
   (If you'd rather reuse your existing distribution cert instead of minting a new one, use
   `fastlane match import` — see the match docs.)
3. **Add the GitHub repo secrets** (Settings → Secrets and variables → Actions):

   | Secret | What |
   |--------|------|
   | `ASC_KEY_P8_BASE64` | `base64 -i AuthKey_<KEYID>.p8` (the App Store Connect API key) |
   | `ASC_KEY_ID` / `ASC_ISSUER_ID` | from the API key (public, but kept as secrets for tidiness) |
   | `MATCH_GIT_URL` | HTTPS URL of the private match repo |
   | `MATCH_PASSWORD` | the passphrase from step 2 |
   | `MATCH_GIT_BASIC_AUTHORIZATION` | `base64 "<gh-user>:<PAT-with-repo-scope>"` — lets CI read the match repo |
   | `NHAM_KEYCHAIN_PASSWORD` | any string; password for the ephemeral CI keychain |
   | `KALLO_REVENUECAT_APPLE_API_KEY` | client-public RevenueCat iOS SDK key (`appl_...`) |

   Both build profiles run against `https://kallo.fit`. The retired internal service must not be revived just
   for billing tests. Until a separately approved QA backend exists, test the
   complete sandbox server flow locally (or through a short-lived tunnel);
   TestFlight store transactions are sandbox transactions and production
   entitlement reconciliation intentionally rejects them.

Client-public values (`API_BASE_URL`, `SUPABASE_*`, the Google client IDs, team ID) are baked
into the `Fastfile` defaults — no secrets needed.

The [local build](#local-testflight-build) also pulls signing
from match, so export `MATCH_GIT_URL` + `MATCH_PASSWORD` first (same as the seed). Outside CI it's
not read-only, so it can refresh the cert/profile if needed. Add them to your shell profile or a
local env file so you don't re-export each time.
