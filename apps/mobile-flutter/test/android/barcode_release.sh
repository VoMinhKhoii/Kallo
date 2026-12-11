#!/usr/bin/env bash
set -euo pipefail

apk=${1:?Pass the path to the release APK}
analyzer="${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK}/cmdline-tools/latest/bin/apkanalyzer"

for registrar in \
  com.google.mlkit.common.internal.CommonComponentRegistrar \
  com.google.mlkit.vision.common.internal.VisionCommonRegistrar \
  com.google.mlkit.vision.barcode.internal.BarcodeRegistrar; do
  method=$("$analyzer" dex code --class "$registrar" --method '<init>()V' "$apk")
  if ! grep -Fq 'public constructor <init>()V' <<<"$method"; then
    echo "Missing public no-argument constructor on $registrar" >&2
    exit 1
  fi
done
