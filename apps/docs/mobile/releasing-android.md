# Releasing on Google Play

The Android app is `fit.kallo.app`. That ID is permanent once the first bundle is
uploaded: Play, RevenueCat and the Android Google OAuth client are all keyed on it.

## One-time setup

**Toolchain.** Gradle 8 needs JDK 17 (JDK 23 fails), and Flutter needs an Android SDK:

```bash
brew install openjdk@17
brew install --cask android-commandlinetools
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
sdkmanager --sdk_root=$ANDROID_HOME "platform-tools" "platforms;android-36" "build-tools;36.0.0"
flutter config --android-sdk $ANDROID_HOME \
  --jdk-dir /opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
```

The first build downloads the other platforms, NDK and CMake it needs (about 10 minutes).

**Upload key.** Play App Signing holds the real signing key. We only keep an upload
key, and Google can reset it if it is lost. Keep it out of the repo, in a password manager:

```bash
keytool -genkeypair -keystore ~/.android-keys/kallo-upload.jks -alias upload \
  -keyalg RSA -keysize 2048 -validity 10000
```

Then create `apps/mobile-flutter/android/key.properties` (gitignored):

```properties
storeFile=/Users/<you>/.android-keys/kallo-upload.jks
storePassword=…
keyAlias=upload
keyPassword=…
```

Without this file a release build is signed with the debug key, which Play rejects.
`tool/build_android_release.sh` refuses to run without it.

## Build

```bash
cd apps/mobile-flutter
BUILD_NUMBER=6 KALLO_REVENUECAT_GOOGLE_API_KEY=goog_… KALLO_FIREBASE_ANDROID_API_KEY=… \
  ./tool/build_android_release.sh
```

The script points the build at the prod backend, using the same client-public values
as `ios/fastlane/Fastfile`. `BUILD_NUMBER` is Play's `versionCode` and must be higher
than the last upload. `KALLO_FIREBASE_ANDROID_API_KEY` turns push notifications on: it is the
Android app's API key in the Firebase console (project `cal-487315` → Project settings). The
script warns when it is missing. `KALLO_POSTHOG_KEY` and `KALLO_SENTRY_DSN` are optional.
The output is `build/app/outputs/bundle/release/app-release.aab`.

To check barcode startup and push before a Play upload, build a release APK from
the same checkout and test that ML Kit and Firebase can still find their
component constructors in the packaged DEX, and that the push service and the
Firebase resources are still there. Run these commands from the Flutter app directory with
`ANDROID_HOME` pointing to the Android SDK:

```bash
KALLO_FIREBASE_ANDROID_API_KEY=… flutter build apk --release
bash test/android/barcode_release.sh build/app/outputs/flutter-apk/app-release.apk
bash test/android/push_release.sh build/app/outputs/flutter-apk/app-release.apk
```

Install the configured app from the Play internal testing track for the device
check. With camera permission granted, open **Scan product → Barcode** and
scan a retail barcode. The product lookup should start.

CI makes the same APK and runs `barcode_release.sh` in
`.github/workflows/android-release-build-check.yml`. It runs when the Android project, the pub
dependencies or that script change, and by hand from the Actions tab. It has no secrets, so the
APK is signed with the debug key and nothing is uploaded.

## Play Console

1. Create the app with package `fit.kallo.app` and turn on Play App Signing (the default).
2. Upload the bundle to **Internal testing** first.
3. A personal developer account created after Nov 2023 must run a **closed test with
   at least 12 testers for 14 days in a row** before it can apply for production.
4. Fill in Data safety (crash data and product interaction, linked to the user, not
   used for tracking; see `docs/MONITORING.md`; and, once a build has the Firebase key,
   **Device or other IDs**: the push token, collected for app functionality, linked to the
   user, not used for tracking), the content rating, the target
   audience and the privacy policy URL (`https://kallo.fit/privacy`).

5. Before distributing the voice build, declare **Audio files → Voice or sound
   recordings** in [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469).
   Collection is optional, linked to the account, for app functionality and
   accuracy evaluation (analytics). An adult can allow a review copy for up to
   seven days, so the feature cannot be declared entirely ephemeral. Verify
   Google's processor role against Play's service provider exception and check
   the policy URL. Exercise microphone denial, cancellation and removal in
   Settings → Preferences on a physical device. See [Meal dictation](../../../docs/VOICE.md).

6. Before a build with Health Connect reaches closed testing, complete the
   [health apps declaration](https://support.google.com/googleplay/android-developer/answer/14738291)
   with **Activity and Fitness** and **Nutrition and Weight Management**, and give a reason for
   each permission: `WRITE_NUTRITION` sends logged meals, `WRITE_WEIGHT` sends typed weights,
   `READ_WEIGHT` brings in weights from scales and other apps, `READ_STEPS` saves the daily total
   and shows today's on the Health Connect page. Google asks that each one has
   [a clear benefit for the user](https://support.google.com/googleplay/android-developer/answer/12991134),
   so keep that count on the page while steps are not used elsewhere. In Data safety, add
   **Health info** (weight) and **Fitness info** (steps): collected, optional, linked to the
   account, for app functionality, not shared. The privacy policy that names them must be live.

## Google sign-in

Android Google sign-in checks the app's signing certificate. Add an **Android** OAuth
client for `fit.kallo.app` in Google Cloud with **two** SHA-1 fingerprints: the
upload key's (`keytool -list -v -keystore …`) and the **app signing key's** from
Play Console → Test and release → App integrity. Installs from Play are signed with
the second one, so leaving it out breaks sign-in only for Play installs.

## Launcher icon

Android 8 and later draw `mipmap-anydpi-v26/ic_launcher.xml`: the K in
`drawable/ic_launcher_foreground.xml` on espresso `#2C2416`. The K is half as tall as the visible
part of the icon, the same as in `docs/brand/kallo/assets/app-icon.svg`. Android 13 and later use
the K alone for themed icons. The `ic_launcher.png` files are for Android 7.
`test/android/launcher_icon_test.dart` checks all of it.

## Backups

Kallo keeps nothing in Google backup and copies nothing to a new phone. Meals and the profile live
on the server, and the sign-in session should not leave the device. It takes two settings in
`AndroidManifest.xml`:

- `allowBackup="false"` stops cloud backup on every version, and phone-to-phone transfer up to
  Android 11.
- Android 12 and later ignore that setting for phone-to-phone transfer, so
  `res/xml/data_extraction_rules.xml` excludes every storage area from it.

`test/android/backup_test.dart` checks both settings.
