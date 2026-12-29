#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# Produce an unsigned, aligned release APK using the Android SDK and javac (or ECJ).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}"
BT="${ANDROID_BUILD_TOOLS:-$(ls -1d "$SDK"/build-tools/* | sort -V | tail -n 1)}"
if [[ -z "${ANDROID_JAR:-}" ]]; then
  if [[ -f "$SDK/platforms/android-34/android.jar" ]]; then
    AJ="$SDK/platforms/android-34/android.jar"
  elif [[ -f "$SDK/platforms/android-35/android.jar" ]]; then
    AJ="$SDK/platforms/android-35/android.jar"
  else
    AJ="$(ls -1 "$SDK"/platforms/android-*/android.jar | sort -V | tail -n 1)"
  fi
else
  AJ="$ANDROID_JAR"
fi
OUT="$ROOT/build-direct"
mkdir -p "$OUT/classes" "$OUT/dex" "$OUT/gen"
"$BT/aapt2" compile --dir "$ROOT/app/src/main/res" -o "$OUT/resources.zip"
"$BT/aapt2" link -I "$AJ" --manifest "$ROOT/app/src/main/AndroidManifest.xml" --min-sdk-version 26 --target-sdk-version 34 --version-code 1 --version-name 0.1.0-ad5m.1 -A "$ROOT/app/src/main/assets" -R "$OUT/resources.zip" --java "$OUT/gen" -o "$OUT/resources.apk"
mapfile -d '' SOURCES < <(find "$ROOT/app/src/main/java" "$OUT/gen" -name '*.java' -print0)
if [[ -n "${ECJ_JAR:-}" ]]; then
  java -jar "$ECJ_JAR" -source 1.8 -target 1.8 -proc:none -encoding UTF-8 -bootclasspath "$AJ" -d "$OUT/classes" "${SOURCES[@]}"
else
  JAVAC="${JAVAC:-javac}"
  if ! command -v "$JAVAC" >/dev/null 2>&1 && [[ -x /opt/android-studio/jbr/bin/javac ]]; then
    JAVAC=/opt/android-studio/jbr/bin/javac
  fi
  export PATH="$(dirname "$JAVAC"):$PATH"
  "$JAVAC" --release 8 -proc:none -encoding UTF-8 -classpath "$AJ" -d "$OUT/classes" "${SOURCES[@]}"
fi
mapfile -d '' CLASSES < <(find "$OUT/classes" -name '*.class' -print0)
"$BT/d8" --lib "$AJ" --min-api 26 --output "$OUT/dex" "${CLASSES[@]}"
cp "$OUT/resources.apk" "$OUT/unsigned.apk"
if command -v zip >/dev/null 2>&1; then
  (cd "$OUT/dex" && zip -q "$OUT/unsigned.apk" classes.dex)
else
  python3 - "$OUT/unsigned.apk" "$OUT/dex/classes.dex" <<'PY'
import sys, zipfile
with zipfile.ZipFile(sys.argv[1], "a", compression=zipfile.ZIP_DEFLATED) as zf:
    zf.write(sys.argv[2], "classes.dex")
PY
fi
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/AD5M-Control-Center-CE-unsigned.apk"
printf 'Unsigned APK: %s\n' "$OUT/AD5M-Control-Center-CE-unsigned.apk"
