#!/usr/bin/env bash
# CI helper: generate android/ for the Flutter WebView wrapper, then
# pub get + release build. Everything interesting is written to
# $GITHUB_STEP_SUMMARY so failures are diagnosable even when the
# Actions log CDN is unreachable from the dev sandbox.
set -u
cd "$(dirname "$0")"

LOG=/tmp/ci_flutter.log
: > "$LOG"

note() { printf '%s\n' "$*" >> "$LOG"; }

# run_step <label> <command...> : log output, return command's exit code
run_step() {
  local label="$1"; shift
  note "=== $label ==="
  note "\$ $*"
  "$@" >> "$LOG" 2>&1
  local rc=$?
  note "exit=$rc"
  return $rc
}

dump_summary() {
  # dump_summary <title> <logfile-tail-lines>
  {
    echo "### $1"
    echo '```'
    tail -"${2:-60}" "$LOG"
    echo '```'
  } >> "$GITHUB_STEP_SUMMARY" 2>/dev/null || true
}

# emit the log tail as ONE multi-line ::error:: annotation (%0A-encoded),
# because annotations are the only channel readable from the dev sandbox.
emit_log() {
  # emit_log <title> <logfile-tail-lines>
  local title="$1" n="${2:-40}" msg
  msg=$(tail -n "$n" "$LOG" | sed -e 's/%/%25/g' -e 's/\r/%0D/g' | awk 'BEGIN{ORS=""} NR>1{printf "%%0A"} {printf "%s", $0}')
  echo "::error::${title}::${msg}"
}

echo "::notice::ci_create_android.sh starting in $(pwd)"

# --- 1. generate the android/ project -------------------------------------
if run_step "flutter create (existing project dir)" \
    flutter create --platforms=android --project-name doodle_district --org com.doodledistrict .; then
  note "create '.' OK"
else
  echo "::warning::flutter create '.' failed — retrying into a temp directory"
  rm -rf /tmp/genapk
  if run_step "flutter create (temp dir)" \
      flutter create --platforms=android --project-name doodle_district --org com.doodledistrict /tmp/genapk; then
    cp -R /tmp/genapk/android ./android
    note "copied android/ from temp project"
  else
    note "temp-dir create failed too"
  fi
fi

if [ ! -f android/app/src/main/AndroidManifest.xml ]; then
  dump_summary "FAILED: no AndroidManifest.xml after flutter create" 80
  {
    echo '### workspace (android_app)'
    echo '```'
    find . -maxdepth 4 -not -path './assets/*' | sort | head -80
    echo '```'
  } >> "$GITHUB_STEP_SUMMARY" 2>/dev/null || true
  echo "::error::flutter create did not produce android/app/src/main/AndroidManifest.xml"
  emit_log "flutter create crash log (tail)" 60
  exit 1
fi

if ! grep -q "loadFlutterAsset" lib/main.dart; then
  echo "::error::lib/main.dart no longer contains loadFlutterAsset"
  exit 1
fi

# --- 1b. app icon + display name -------------------------------------------
MANIFEST=android/app/src/main/AndroidManifest.xml
if [ -f ../android_overrides/ic_launcher.xml ]; then
  mkdir -p android/app/src/main/res/drawable
  cp ../android_overrides/ic_launcher.xml android/app/src/main/res/drawable/ic_launcher.xml
  sed -i 's/android:icon="@[^"]*"/android:icon="@drawable\/ic_launcher"/' "$MANIFEST"
  note "applied custom launcher icon"
else
  note "WARNING: android_overrides/ic_launcher.xml missing — default icon kept"
fi
sed -i 's/android:label="[^"]*"/android:label="Doodle District"/' "$MANIFEST"
note "app label set to 'Doodle District'"
grep -o 'android:icon="[^"]*"\|android:label="[^"]*"' "$MANIFEST" | head -4 >> "$LOG"

# --- 1c. skip Android "vital" lint: the bundled AGP lint crashes on JDK 17
# (NoSuchMethodError List.removeLast) and is flaky in CI otherwise.
GP=android/gradle.properties
if [ -f "$GP" ] && ! grep -q "android.lint.checkReleaseBuilds" "$GP"; then
  {
    echo "android.lint.checkReleaseBuilds=false"
    echo "android.lint.abortOnError=false"
  } >> "$GP"
  note "disabled release lint vital checks in $GP"
fi

# --- 2. resolve packages ---------------------------------------------------
if ! run_step "flutter pub get" flutter pub get; then
  dump_summary "FAILED: flutter pub get" 60
  echo "::error::flutter pub get failed"
  emit_log "flutter pub get log (tail)" 40
  exit 1
fi

# --- 3. build the release APK ---------------------------------------------
if ! run_step "flutter build apk --release" flutter build apk --release; then
  dump_summary "FAILED: flutter build apk" 100
  echo "::error::flutter build apk failed"
  emit_log "flutter build log (tail)" 60
  exit 1
fi

APK=build/app/outputs/flutter-apk/app-release.apk
if [ ! -f "$APK" ]; then
  dump_summary "FAILED: apk not found at $APK" 60
  echo "::error::build succeeded but $APK is missing"
  exit 1
fi

dump_summary "SUCCESS: $APK" 30
ls -la "$APK" >> "$GITHUB_STEP_SUMMARY" 2>/dev/null || true
echo "::notice::APK built: $APK ($(wc -c < "$APK") bytes)"
