set -euo pipefail
fixture=$1
out=$2
tools="$ANDROID_HOME/build-tools/36.0.0"
platform="$ANDROID_HOME/platforms/android-36/android.jar"
mkdir -p "$out/classes" "$out/dex"
javac --release 17 -classpath "$platform" -d "$out/classes" "$fixture/FixtureActivity.java"
jar cf "$out/fixture.jar" -C "$out/classes" .
"$tools/d8" --lib "$platform" --min-api 34 --output "$out/dex" "$out/fixture.jar"
keytool -genkeypair -alias debug -keyalg RSA -keysize 2048 \
  -keystore "$out/key.jks" -storepass android -keypass android \
  -dname "CN=Android CI Fixture" -validity 30
for role in first second; do
  app=fit.kallo.healthfixture
  if [[ $role == second ]]; then app+=.second; fi
  "$tools/aapt2" link -I "$platform" --manifest "$fixture/AndroidManifest.xml" \
    --rename-manifest-package "$app" -o "$out/$role-unsigned.apk"
  (cd "$out/dex" && zip -q "$out/$role-unsigned.apk" classes.dex)
  "$tools/apksigner" sign --ks "$out/key.jks" --ks-pass pass:android \
    --out "$out/fixture-$role.apk" "$out/$role-unsigned.apk"
done
