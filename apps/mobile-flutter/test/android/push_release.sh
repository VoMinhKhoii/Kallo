#!/usr/bin/env bash
set -euo pipefail

apk=${1:?Pass the path to a release APK built with KALLO_FIREBASE_ANDROID_API_KEY}
sdk="${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK}"
analyzer="$sdk/cmdline-tools/latest/bin/apkanalyzer"

for component in \
  com.google.firebase.messaging.FirebaseMessagingRegistrar \
  com.google.firebase.installations.FirebaseInstallationsRegistrar \
  com.google.firebase.datatransport.TransportRegistrar \
  fit.kallo.app.push.notice.PushMessagingService \
  fit.kallo.app.push.reminder.CloseDayReceiver; do
  method=$("$analyzer" dex code --class "$component" --method '<init>()V' "$apk")
  if ! grep -Fq 'public constructor <init>()V' <<<"$method"; then
    echo "Missing public no-argument constructor on $component" >&2
    exit 1
  fi
done

names=$("$analyzer" resources names --config default --type string "$apk")
for name in google_app_id gcm_defaultSenderId google_api_key project_id; do
  if ! grep -Fxq "$name" <<<"$names"; then
    echo "Missing string resource $name" >&2
    exit 1
  fi
done
