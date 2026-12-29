#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}"
if [[ -z "${ANDROID_JAR:-}" ]]; then
  if [[ -f "$SDK/platforms/android-34/android.jar" ]]; then
    ANDROID_JAR="$SDK/platforms/android-34/android.jar"
  elif [[ -f "$SDK/platforms/android-35/android.jar" ]]; then
    ANDROID_JAR="$SDK/platforms/android-35/android.jar"
  else
    ANDROID_JAR="$(ls -1 "$SDK"/platforms/android-*/android.jar | sort -V | tail -n 1)"
  fi
fi
: "${ANDROID_JAR:?Path to Android android.jar}"
: "${JSON_TEST_JAR:?Path to standalone org.json jar for JVM tests}"
P="$ROOT/app/src/main/java/es/ad5m/control/community"
OUT="$ROOT/build-direct/test"
mkdir -p "$OUT"
if [[ -n "${ECJ_JAR:-}" ]]; then
  JAVA_BIN="${JAVA:-java}"
  "$JAVA_BIN" -jar "$ECJ_JAR" -source 1.8 -target 1.8 -proc:none -encoding UTF-8 -classpath "$JSON_TEST_JAR:$ANDROID_JAR" -d "$OUT" "$P"/{Languages,PrinterClient,ControlPolicy,MonitorState,JobTracker,ReleaseVersion,UpdateChecker}.java "$ROOT/tests"/{LanguagesTest,MonitorStateTest,ControlAndHistoryTest,ReleaseVersionTest}.java
else
  JAVAC="${JAVAC:-javac}"
  if ! command -v "$JAVAC" >/dev/null 2>&1 && [[ -x /opt/android-studio/jbr/bin/javac ]]; then
    JAVAC=/opt/android-studio/jbr/bin/javac
  fi
  export PATH="$(dirname "$JAVAC"):$PATH"
  JAVA_BIN="$(dirname "$JAVAC")/java"
  "$JAVAC" --release 8 -proc:none -encoding UTF-8 -classpath "$JSON_TEST_JAR:$ANDROID_JAR" -d "$OUT" "$P"/{Languages,PrinterClient,ControlPolicy,MonitorState,JobTracker,ReleaseVersion,UpdateChecker}.java "$ROOT/tests"/{LanguagesTest,MonitorStateTest,ControlAndHistoryTest,ReleaseVersionTest}.java
fi
"${JAVA_BIN:-java}" -cp "$OUT:$JSON_TEST_JAR" es.ad5m.control.community.MonitorStateTest
"${JAVA_BIN:-java}" -cp "$OUT:$JSON_TEST_JAR" es.ad5m.control.community.ControlAndHistoryTest
"${JAVA_BIN:-java}" -cp "$OUT:$JSON_TEST_JAR:$ANDROID_JAR" es.ad5m.control.community.ReleaseVersionTest
"${JAVA_BIN:-java}" -cp "$OUT" es.ad5m.control.community.LanguagesTest
